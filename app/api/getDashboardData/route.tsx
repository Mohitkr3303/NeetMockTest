import { authOptions } from "@/lib/nextAuth";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { connection, NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    await connection();

    const session = await getServerSession(authOptions);
    if (!session)
      return NextResponse.json(
        {
          status: false,
          message: "Unauthorised User",
        },
        {
          status: 401,
        },
      );

    const UserDashboardData = await prisma.userInfo.findMany({
      where: {
        authorId: Number(session.user.id),
      },
      include: {
        PracticeQuestion: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!UserDashboardData) {
      return NextResponse.json(
        {
          status: false,
          message: "Failed to Find Dashboard Data",
        },
        {
          status: 500,
        },
      );
    }

    const userPracticeQuestionData = await prisma.userPracticeQuestion.findMany(
      {
        where: {
          authorId: Number(session.user.id),
        },
        include: {
          userInfos: true,
        },
      },
    );

    if (!userPracticeQuestionData) {
      return NextResponse.json(
        {
          status: false,
          message: "Failed to Find User Practice Question Data",
        },
        {
          status: 500,
        },
      );
    }

    type PerformanceStats = {
      totalAttempted: number;
      correctAnswers: number;
      incorrectAnswers: number;
    };

    const subjectStats: Record<string, PerformanceStats> = {};
    const chapterStats: Record<string, PerformanceStats & { subject: string }> =
      {};

    const addStats = (
      store: Record<string, PerformanceStats>,
      key: string,
      type: "attempted" | "correct" | "incorrect",
    ) => {
      if (!store[key]) {
        store[key] = {
          totalAttempted: 0,
          correctAnswers: 0,
          incorrectAnswers: 0,
        };
      }

      if (type === "attempted") store[key].totalAttempted++;
      if (type === "correct") store[key].correctAnswers++;
      if (type === "incorrect") store[key].incorrectAnswers++;
    };

    let totalQuestionsAttempted = 0;
    let totalCorrectAnswers = 0;
    let totalIncorrectAnswers = 0;
    let totalUnattempted = 0;
    let totalPracticeTimeSeconds = 0;

    for (const practice of userPracticeQuestionData) {
      totalQuestionsAttempted += practice.attemptedQuestion.length;
      totalCorrectAnswers += practice.correctSolution.length;
      totalIncorrectAnswers += practice.incorrectSolution.length;
      totalUnattempted += practice.unAttemptedQuestion.length;
      totalPracticeTimeSeconds += practice.practiceTime;

      // Subject-wise attempted questions
      for (const subject of practice.subjectAttemptedQuestion) {
        addStats(subjectStats, subject, "attempted");
      }

      // Subject-wise correct questions
      for (const subject of practice.subjectCorrectAttemptedQuestion) {
        addStats(subjectStats, subject, "correct");
      }

      // Subject-wise incorrect questions
      for (const subject of practice.SubjectIncorrectAttemptedQuestion) {
        addStats(subjectStats, subject, "incorrect");
      }

      // Chapter-wise attempted questions
      practice.chapterAttemptedQuestion.forEach((chapter, index) => {
        const subject = practice.subjectAttemptedQuestion[index] ?? "Unknown";

        if (!chapterStats[chapter]) {
          chapterStats[chapter] = {
            subject,
            totalAttempted: 0,
            correctAnswers: 0,
            incorrectAnswers: 0,
          };
        }

        chapterStats[chapter].totalAttempted++;
      });

      // Chapter-wise correct questions
      for (const chapter of practice.chapterCorrectAttemptedQuestion) {
        if (chapterStats[chapter]) {
          chapterStats[chapter].correctAnswers++;
        }
      }

      // Chapter-wise incorrect questions
      for (const chapter of practice.chapterIncorrectAttemptedQuestion) {
        if (chapterStats[chapter]) {
          chapterStats[chapter].incorrectAnswers++;
        }
      }
    }

    const calculateAccuracy = (correct: number, attempted: number) => {
      return attempted ? Number(((correct / attempted) * 100).toFixed(1)) : 0;
    };

    const subjectPerformance = Object.entries(subjectStats).map(
      ([subject, stats]) => ({
        subject,
        ...stats,
        accuracy: calculateAccuracy(stats.correctAnswers, stats.totalAttempted),
      }),
    );

    const weakChapters = Object.entries(chapterStats)
      .filter(([, stats]) => stats.totalAttempted >= 5)
      .map(([chapter, stats]) => {
        const accuracy = calculateAccuracy(
          stats.correctAnswers,
          stats.totalAttempted,
        );

        return {
          subject: stats.subject,
          chapter,
          totalAttempted: stats.totalAttempted,
          correctAnswers: stats.correctAnswers,
          incorrectAnswers: stats.incorrectAnswers,
          accuracy,
          priority: accuracy < 50 ? "high" : accuracy < 70 ? "medium" : "low",
        };
      })
      .filter((chapter) => chapter.accuracy < 70)
      .sort((a, b) => a.accuracy - b.accuracy);

    const overallAccuracy = calculateAccuracy(
      totalCorrectAnswers,
      totalQuestionsAttempted,
    );

    const recentPractice = [...userPracticeQuestionData]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 5)
      .map((practice) => {
        const chapters = [
          ...new Set([
            ...practice.chapterAttemptedQuestion,
            ...practice.chapterUnattemptedQuestion,
          ]),
        ];

        const subjects = [
          ...new Set([
            ...practice.subjectAttemptedQuestion,
            ...practice.subjectUnattemptedQuestion,
          ]),
        ];

        const attempted = practice.attemptedQuestion.length;
        const correct = practice.correctSolution.length;
        const incorrect = practice.incorrectSolution.length;

        return {
          practiceId: practice.id,
          chapter: chapters.length === 1 ? chapters[0] : "Multiple Chapters",
          subject: subjects.length === 1 ? subjects[0] : "Multiple Subjects",
          totalQuestions: attempted + practice.unAttemptedQuestion.length,
          correctAnswers: correct,
          incorrectAnswers: incorrect,
          accuracy: calculateAccuracy(correct, attempted),
          practiceTimeMinutes: Math.round(practice.practiceTime / 60),
          createdAt: practice.createdAt,
        };
      });

    const getISTDate = (date: Date) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(date);

    const weeklyActivity: Record<
      string,
      { questionsAttempted: number; correctAnswers: number }
    > = {};

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);

      const dateKey = getISTDate(date);

      weeklyActivity[dateKey] = {
        questionsAttempted: 0,
        correctAnswers: 0,
      };
    }

    for (const practice of userPracticeQuestionData) {
      const dateKey = getISTDate(new Date(practice.createdAt));

      if (weeklyActivity[dateKey]) {
        weeklyActivity[dateKey].questionsAttempted +=
          practice.attemptedQuestion.length;

        weeklyActivity[dateKey].correctAnswers +=
          practice.correctSolution.length;
      }
    }

    const dailyActivity = Object.entries(weeklyActivity).map(
      ([date, stats]) => ({
        date,
        ...stats,
      }),
    );

    const weeklyTotalQuestions = dailyActivity.reduce(
      (sum, day) => sum + day.questionsAttempted,
      0,
    );

    const weeklyCorrectAnswers = dailyActivity.reduce(
      (sum, day) => sum + day.correctAnswers,
      0,
    );

    const weeklyProgress = {
      totalQuestions: weeklyTotalQuestions,
      correctAnswers: weeklyCorrectAnswers,
      accuracy: calculateAccuracy(weeklyCorrectAnswers, weeklyTotalQuestions),
      practiceTimeMinutes: Math.round(
        userPracticeQuestionData
          .filter((practice) => {
            const date = getISTDate(new Date(practice.createdAt));
            return Object.hasOwn(weeklyActivity, date);
          })
          .reduce((sum, practice) => sum + practice.practiceTime, 0) / 60,
      ),
      dailyActivity,
    };

    const previousPracticeFirst = UserDashboardData[0];

    const today = getISTDate(new Date());

    const getDayNumber = (date: string) =>
      Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86400000);

    let streak = 0;

    if (previousPracticeFirst) {
      const previousDate = getISTDate(
        new Date(previousPracticeFirst.createdAt),
      );

      const difference = getDayNumber(today) - getDayNumber(previousDate);

      if (difference === 0) {
        streak = previousPracticeFirst.streak;
      } else if (difference === 1) {
        streak = previousPracticeFirst.streak + 1;
      }
    }

    const latestMockTests = await prisma.userPracticeQuestion.findMany({
      where: {
        authorId: Number(session.user.id),
        isMockTest: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 3,
      select: {
        id: true,
        mockTestResult: true,
        createdAt: true,
      },
    });

    const estimatedScore =
      latestMockTests.length === 0
        ? null
        : Math.round(
            latestMockTests.reduce(
              (total, test) => total + test.mockTestResult,
              0,
            ) / latestMockTests.length,
          );

    return NextResponse.json({
      success: true,
      message: "Dashboard data fetched successfully",

      data: {
        profile: {
          name: session.user.name ?? "Student",
          exam: "NEET",
          examYear: 2027,
          dailyStudyGoalHours: 9,
        },

        overview: {
          totalQuestionsAttempted,
          totalCorrectAnswers,
          totalIncorrectAnswers,
          totalUnattempted,
          accuracy: overallAccuracy,
          totalPracticeTimeMinutes: Math.round(totalPracticeTimeSeconds / 60),
          currentStreak: streak,
        },

        neetScore: {
          estimatedScore,
          maximumScore: 720,
          testsUsed: latestMockTests.length,
          note:
            latestMockTests.length === 0
              ? "Attempt a full mock test to see your estimated NEET score."
              : `Estimated from your latest ${latestMockTests.length} mock test(s). Not a guaranteed NEET result.`,
        },
        subjectPerformance,

        weakChapters,

        recentPractice,

        weeklyProgress,

        todayGoal: {
          targetHours: 9,
          completedHours: 0,
          remainingHours: 9,
          progressPercentage: 0,
          tasks: [],
        },
      },
    });
  } catch (error) {
    console.error("Failed to Get Dashboard Data: ", error);
    return NextResponse.json(
      {
        status: false,
        message: error || "Failed to Get Dashboard Data",
      },
      {
        status: 500,
      },
    );
  }
}
