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

    const rows = await prisma.question.findMany({
      where: { id: { in: ids } },
    });

    let score = 0;
    const correct: Record<number, number> = {};

    for (const q of rows) {
      correct[q.id] = q.answer;
      if (picked?.[q.id] !== undefined) {
        score += picked[q.id] === q.answer ? 4 : -1;
      }
    }

    return NextResponse.json({ score, total: rows.length * 4, correct });
  } catch (error) {
    console.error("Submit API Error:", error);
    return fail("Something went wrong", 500);
  }
}
