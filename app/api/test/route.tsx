// app/api/test/route.ts
import { authOptions } from "@/lib/nextAuth";
import { prisma } from "@/lib/prisma";
import redisConnection from "@/lib/redis";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

const CACHE_KEY = "project-4:all-questions";
const CACHE_TTL = 86400;
const MAX_QUESTIONS = 180;

const fail = (message: string, status: number) =>
  NextResponse.json({ status: false, message }, { status });

const findAll = () => prisma.question.findMany({ orderBy: { id: "asc" } });

async function getQuestions(): Promise<Awaited<ReturnType<typeof findAll>>> {
  try {
    const redis = await redisConnection();
    const cached = await redis.get(CACHE_KEY);
    if (cached) return JSON.parse(String(cached));

    const save = await prisma.question.createMany({
      data: JSON.parse(String(cached)),
      skipDuplicates: true,
    });

    console.log("save", save);

    const questions = await findAll();
    if (questions.length) {
      await redis.set(CACHE_KEY, JSON.stringify(questions), {
        expiration: { type: "EX", value: CACHE_TTL },
      });
    }
    return questions;
  } catch (error) {
    console.error("Redis Error:", error);
    return findAll(); // Redis down? Use the database
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return fail("Unauthorised User", 401);

    const params = req.nextUrl.searchParams;
    const chapter = params.get("chapter");
    const difficulty = params.get("difficulty")?.toLowerCase();

    const filtered = (await getQuestions()).filter(
      (q) =>
        (!chapter || q.chapter === chapter) &&
        (!difficulty || String(q.difficulty).toLowerCase() === difficulty),
    );

    // Only the count, for the dropdown
    if (params.has("meta")) {
      return NextResponse.json({ available: filtered.length });
    }

    // Shuffle
    for (let i = filtered.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [filtered[i], filtered[j]] = [filtered[j], filtered[i]];
    }

    const requested = Number(params.get("count")) || 20;
    const count = Math.min(Math.max(requested, 1), MAX_QUESTIONS);

    // Never send answers to the frontend
    return NextResponse.json(
      filtered.slice(0, count).map(({ answer, ...question }) => question),
    );
  } catch (error) {
    console.error("Question API Error:", error);
    return fail("Something went wrong", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) return fail("Unauthorised User", 401);

    const { ids, picked = {} } = await req.json();

    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_QUESTIONS) {
      return fail("Invalid question list", 400);
    }

    // if (
    //   !Array.isArray(ids) ||
    //   ids.length !== 180 ||
    //   !ids.every((id) => Number.isInteger(id)) ||
    //   new Set(ids).size !== 180
    // ) {
    //   return fail("A mock test must contain 180 unique questions", 400);
    // }

    const rows = await prisma.question.findMany({
      where: { id: { in: ids } },
    });

    if (rows.length !== ids.length) {
      return fail("Some questions were not found", 400);
    }

    let score = 0;
    const UnattemptedQues: string[] = [];
    const attemptedQues: string[] = [];
    const incorrectAttemptedQues: string[] = [];
    const correctAttemptedQues: string[] = [];

    const subjectCorrectAttemptedQues: string[] = [];
    const subjectIncorrectAttemptedQues: string[] = [];

    const chapterCorrectAttemptedQues: string[] = [];
    const chapterIncorrectAttemptedQues: string[] = [];

    const subjectAttemptedQues: string[] = [];
    const chapterAttemptedQues: string[] = [];

    const subjectUnattemptedQues: string[] = [];
    const chapterUnattemptedQues: string[] = [];

    // Store correct answers using question IDs
    const correct: Record<number, number> = {};

    if (!picked || typeof picked !== "object" || Array.isArray(picked)) {
      return fail("Invalid answer format", 400);
    }

    for (const q of rows) {
      correct[q.id] = q.answer;

      const selectedAnswer = picked?.[q.id];

      if (
        selectedAnswer !== undefined &&
        selectedAnswer !== null &&
        selectedAnswer !== ""
      ) {
        const answer = Number(selectedAnswer);

        if (
          !Number.isInteger(answer) ||
          answer < 0 ||
          answer >= q.options.length
        ) {
          return fail(`Invalid answer for question ${q.id}`, 400);
        }

        attemptedQues.push(String(q.id));

        chapterAttemptedQues.push(q.chapter);
        subjectAttemptedQues.push(q.subject);

        if (answer === q.answer) {
          score += 4;
          correctAttemptedQues.push(String(q.id));
          chapterCorrectAttemptedQues.push(q.chapter);
          subjectCorrectAttemptedQues.push(q.subject);
        } else {
          score -= 1;
          incorrectAttemptedQues.push(String(q.id));
          chapterIncorrectAttemptedQues.push(q.chapter);
          subjectIncorrectAttemptedQues.push(q.subject);
        }
      } else {
        UnattemptedQues.push(String(q.id));
        subjectUnattemptedQues.push(q.subject);
        chapterUnattemptedQues.push(q.chapter);
      }
    }

    const PracticeQuestionDataTest = await prisma.$transaction(async (tx) => {
      const practice = await tx.userPracticeQuestion.create({
        data: {
          correctSolution: correctAttemptedQues,
          attemptedQuestion: attemptedQues,
          totalQuestion: ids.map(String),
          practiceTime: ids.length * 60,
          authorId: Number(session.user.id),
          unAttemptedQuestion: UnattemptedQues,
          incorrectSolution: incorrectAttemptedQues,
          totalSolution: rows.map((q) => String(q.answer)),
          chapterAttemptedQuestion: chapterAttemptedQues,
          chapterCorrectAttemptedQuestion: chapterCorrectAttemptedQues,
          chapterIncorrectAttemptedQuestion: chapterIncorrectAttemptedQues,
          chapterUnattemptedQuestion: chapterUnattemptedQues,
          subjectAttemptedQuestion: subjectAttemptedQues,
          subjectCorrectAttemptedQuestion: subjectCorrectAttemptedQues,
          subjectUnattemptedQuestion: subjectUnattemptedQues,
          SubjectIncorrectAttemptedQuestion: subjectIncorrectAttemptedQues,
          isMockTest: new Set(ids).size === 180 ? true : false,
          mockTestResult: score,
        },
      });

      await tx.userInfo.create({
        data: {
          authorId: Number(session.user.id),
          PracticeQuestionId: practice.id,
        },
      });

      return practice;
    });

    return NextResponse.json({
      score,
      total: rows.length * 4,
      correct,
    });
  } catch (error) {
    console.error("Submit API Error:", error);
    return fail("Something went wrong", 500);
  }
}
