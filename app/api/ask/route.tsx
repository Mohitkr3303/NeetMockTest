// app/api/ask/route.ts
import { authOptions } from "@/lib/nextAuth";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"; 

const fail = (message: string, status: number) =>
  NextResponse.json({ status: false, message }, { status });

export async function POST(req: NextRequest) {
  try {
    if (!(await getServerSession(authOptions))) return fail("Unauthorised User", 401);

    const { id } = await req.json();
    if (!Number.isInteger(id)) return fail("Invalid question", 400);

    const q = await prisma.question.findUnique({ where: { id } });
    if (!q) return fail("Question not found", 404);

    const prompt = `You are a NEET tutor. Solve this ${q.subject} question step by step in simple English.
Reply in plain text, no markdown or LaTeX, under 180 words, using exactly these headings:
Answer: the correct option
Steps: short numbered steps, one per line
Why others are wrong: one line per wrong option
Remember: one exam tip

Question: ${q.text}
${(q.options as string[]).map((o, i) => `${i + 1}. ${o}`).join("\n")}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY!,
        },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      },
    );
    const data = await res.json();

    if (!res.ok) {
      console.error("Gemini Error:", data);
      return fail(res.status === 429 ? "AI limit reached. Try again later." : "AI is unavailable", 502);
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("");
    return answer ? NextResponse.json({ answer }) : fail("AI gave no answer", 502);
  } catch (error) {
    console.error("Ask API Error:", error);
    return fail("Something went wrong", 500);
  }
}
