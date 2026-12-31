
"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Target,
  Trophy,
  Clock,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Flame,
  ArrowRight,
  Brain,
  Activity,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import axios from "axios";

// ---------------- TYPES ----------------

interface SubjectPerformance {
  subject: string;
  totalAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
}

interface WeakChapter {
  subject: string;
  chapter: string;
  totalAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
  priority: string;
}

interface RecentPractice {
  practiceId: number;
  chapter: string;
  subject: string;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
  practiceTimeMinutes: number;
  createdAt: string;
}

interface DashboardData {
  profile: {
    name: string;
    exam: string;
    examYear: number;
    dailyStudyGoalHours: number;
  };

  overview: {
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    totalIncorrectAnswers: number;
    totalUnattempted: number;
    accuracy: number;
    totalPracticeTimeMinutes: number;
    currentStreak: number;
  };

  neetScore: {
    estimatedScore: number | null;
    maximumScore: number;
    note: string;
  };

  subjectPerformance: SubjectPerformance[];
  weakChapters: WeakChapter[];
  recentPractice: RecentPractice[];

  weeklyProgress: {
    totalQuestions: number;
    correctAnswers: number;
    accuracy: number;
    practiceTimeMinutes: number;
    dailyActivity: {
      date: string;
      questionsAttempted: number;
      correctAnswers: number;
    }[];
  };

  todayGoal: {
    targetHours: number;
    completedHours: number;
    remainingHours: number;
    progressPercentage: number;
    tasks: {
      id: number;
      title: string;
      durationMinutes: number;
      completed: boolean;
    }[];
  };
}

// ---------------- HELPERS ----------------

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN").format(value);

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));

const getSubjectColor = (subject: string) => {
  switch (subject.toLowerCase()) {
    case "biology":
      return {
        bar: "bg-green-500",
        text: "text-green-600",
      };

    case "chemistry":
      return {
        bar: "bg-blue-500",
        text: "text-blue-600",
      };

    case "physics":
      return {
        bar: "bg-orange-500",
        text: "text-orange-600",
      };

    default:
      return {
        bar: "bg-purple-500",
        text: "text-purple-600",
      };
  }
};

const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) return `${remainingMinutes} min`;

  return remainingMinutes
    ? `${hours} hr ${remainingMinutes} min`
    : `${hours} hrs`;
};

const getRelativeDate = (date: string) => {
  const practiceDate = new Date(date);

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(yesterday.getDate() - 1);

  const getISTDate = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(d);

  if (getISTDate(practiceDate) === getISTDate(today)) {
    return "Today";
  }

  if (getISTDate(practiceDate) === getISTDate(yesterday)) {
    return "Yesterday";
  }

  return formatDate(date);
};

// ---------------- COMPONENT ----------------

export default function Dashboard() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    try {
      setLoading(true);
      setError("");

      const response = await axios.get("/api/getDashboardData");

      setDashboard(response.data.data);
    } catch (error) {
      console.error("Error While Fetching Dashboard Data:", error);
      setError("Unable to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <RefreshCw className="mx-auto animate-spin text-blue-600" size={35} />
          <p className="mt-3 text-sm font-medium text-slate-500">
            Loading your NEET dashboard...
          </p>
        </div>
      </main>
    );
  }

  if (error || !dashboard) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
        <div className="max-w-sm rounded-2xl border bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto text-red-500" size={35} />
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            Something went wrong
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {error || "Dashboard data not found."}
          </p>
          <button
            onClick={fetchDashboardData}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const {
    profile,
    overview,
    neetScore,
    subjectPerformance,
    weakChapters,
    recentPractice,
    weeklyProgress,
    todayGoal,
  } = dashboard;

  const stats = [
    {
      title: "Questions Attempted",
      value: formatNumber(overview.totalQuestionsAttempted),
      subtitle: `${formatNumber(weeklyProgress.totalQuestions)} this week`,
      icon: Target,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "Correct Answers",
      value: formatNumber(overview.totalCorrectAnswers),
      subtitle: `${overview.accuracy}% accuracy`,
      icon: CheckCircle2,
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      title: "Practice Time",
      value: formatDuration(overview.totalPracticeTimeMinutes),
      subtitle: "Total practice time",
      icon: Clock,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      title: "Current Streak",
      value: `${overview.currentStreak} Days`,
      subtitle: "Keep it going!",
      icon: Flame,
      color: "text-orange-600",
      bg: "bg-orange-50",
    },
  ];

  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const maxWeeklyQuestions = Math.max(
    ...weeklyProgress.dailyActivity.map(
      (day) => day.questionsAttempted
    ),
    1
  );

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-7">

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-slate-500">
              {today}
            </p>

            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Welcome back, {profile.name}! 👋
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Every question you solve brings you closer to your NEET goal.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-white px-4 py-3 shadow-sm">
            <Trophy className="text-yellow-500" size={22} />
            <div>
              <p className="text-xs text-slate-500">Your Target</p>
              <p className="text-sm font-bold text-slate-800">
                {profile.exam} {profile.examYear}
              </p>
            </div>
          </div>
        </div>

        {/* OVERVIEW STATS */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className={`rounded-xl p-3 ${stat.bg}`}>
                    <Icon className={stat.color} size={22} />
                  </div>

                  <TrendingUp size={18} className="text-green-500" />
                </div>

                <p className="mt-4 text-sm text-slate-500">
                  {stat.title}
                </p>

                <h2 className="mt-1 text-2xl font-bold text-slate-900">
                  {stat.value}
                </h2>

                <p className="mt-2 text-xs text-slate-500">
                  {stat.subtitle}
                </p>
              </div>
            );
          })}
        </section>

        {/* PERFORMANCE */}

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">

          {/* SUBJECT PERFORMANCE */}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Subject Performance
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your accuracy across all subjects
                </p>
              </div>

              <Activity className="text-blue-500" size={22} />
            </div>

            <div className="mt-7 space-y-7">
              {subjectPerformance.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Attempt questions to see subject performance.
                </p>
              ) : (
                subjectPerformance.map((subject) => {
                  const color = getSubjectColor(subject.subject);

                  return (
                    <div key={subject.subject}>
                      <div className="mb-2 flex justify-between text-sm">
                        <span className="font-semibold text-slate-700">
                          {subject.subject}
                        </span>

                        <span className="font-bold text-slate-900">
                          {subject.accuracy}%
                        </span>
                      </div>

                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${color.bar}`}
                          style={{
                            width: `${Math.min(subject.accuracy, 100)}%`,
                          }}
                        />
                      </div>

                      <p className="mt-2 text-xs text-slate-500">
                        {formatNumber(subject.correctAnswers)} correct out of{" "}
                        {formatNumber(subject.totalAttempted)} attempted
                        {" · "}
                        {formatNumber(subject.incorrectAnswers)} incorrect
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* OVERALL ACCURACY */}

          <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Overall Accuracy</h2>
              <Brain size={23} />
            </div>

            <div className="mt-8 flex justify-center">
              <div
                className="flex h-40 w-40 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(white ${overview.accuracy}%, rgba(255,255,255,0.2) ${overview.accuracy}%)`,
                }}
              >
                <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-indigo-700 text-center">
                  <p className="text-4xl font-bold">
                    {overview.accuracy}%
                  </p>
                  <p className="mt-1 text-xs text-blue-100">
                    Accuracy
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-7 border-t border-white/20 pt-5">
              <p className="text-sm text-blue-100">
                Your estimated NEET score
              </p>

              <p className="mt-1 text-3xl font-bold">
                {neetScore.estimatedScore !== null
                  ? `${neetScore.estimatedScore} / ${neetScore.maximumScore}`
                  : `-- / ${neetScore.maximumScore}`}
              </p>

              <p className="mt-3 text-xs text-blue-100">
                {neetScore.note}
              </p>
            </div>
          </div>
        </section>

        {/* WEAK CHAPTERS */}

        <section className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="text-red-500" size={21} />
                <h2 className="text-lg font-bold text-slate-900">
                  Your Weak Chapters
                </h2>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Chapters that need more practice and revision.
              </p>
            </div>

            <span className="text-sm font-semibold text-slate-500">
              {weakChapters.length} chapters identified
            </span>
          </div>

          {weakChapters.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto text-green-500" size={30} />
              <p className="mt-3 text-sm text-slate-500">
                No weak chapters identified yet. Keep practicing!
              </p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
              {weakChapters.slice(0, 6).map((item) => (
                <div
                  key={`${item.subject}-${item.chapter}`}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400">
                      {item.subject}
                    </span>

                    <span
                      className={`rounded-md px-2 py-1 text-xs font-bold ${
                        item.priority === "high"
                          ? "bg-red-50 text-red-600"
                          : "bg-orange-50 text-orange-600"
                      }`}
                    >
                      {item.priority}
                    </span>
                  </div>

                  <h3 className="mt-2 font-semibold text-slate-800">
                    {item.chapter}
                  </h3>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Accuracy
                    </span>

                    <span className="text-sm font-bold text-red-600">
                      {item.accuracy}%
                    </span>
                  </div>

                  <div className="mt-2 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-red-500"
                      style={{
                        width: `${Math.min(item.accuracy, 100)}%`,
                      }}
                    />
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    {item.totalAttempted} attempted ·{" "}
                    {item.correctAnswers} correct
                  </p>

                  <button
                    onClick={() => {
                      // Add your practice page navigation here.
                      console.log("Practice chapter:", item.chapter);
                    }}
                    className="mt-4 w-full rounded-lg bg-red-50 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
                  >
                    Practice Now
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* WEEKLY PROGRESS */}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Weekly Progress
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your question-solving activity over the last 7 days
              </p>
            </div>

            <TrendingUp className="text-blue-500" size={22} />
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-blue-50 p-3">
              <p className="text-xs text-blue-600">Questions</p>
              <p className="mt-1 text-xl font-bold text-blue-900">
                {formatNumber(weeklyProgress.totalQuestions)}
              </p>
            </div>

            <div className="rounded-xl bg-green-50 p-3">
              <p className="text-xs text-green-600">Correct</p>
              <p className="mt-1 text-xl font-bold text-green-900">
                {formatNumber(weeklyProgress.correctAnswers)}
              </p>
            </div>

            <div className="rounded-xl bg-purple-50 p-3">
              <p className="text-xs text-purple-600">Accuracy</p>
              <p className="mt-1 text-xl font-bold text-purple-900">
                {weeklyProgress.accuracy}%
              </p>
            </div>
          </div>

          <div className="mt-7 flex h-40 items-end justify-between gap-2">
            {weeklyProgress.dailyActivity.map((day) => {
              const height =
                (day.questionsAttempted / maxWeeklyQuestions) * 100;

              return (
                <div
                  key={day.date}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="text-xs font-semibold text-slate-600">
                    {day.questionsAttempted}
                  </span>

                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-blue-500 transition-all"
                      style={{
                        height: `${Math.max(height, 3)}%`,
                      }}
                      title={`${day.questionsAttempted} questions`}
                    />
                  </div>

                  <span className="text-[10px] text-slate-500">
                    {new Date(day.date + "T12:00:00").toLocaleDateString(
                      "en-IN",
                      {
                        weekday: "short",
                      }
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* RECENT PRACTICE + DAILY GOAL */}

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">

          {/* RECENT PRACTICE */}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Recent Practice
              </h2>

              <BookOpen className="text-blue-500" size={21} />
            </div>

            <div className="mt-5 space-y-4">
              {recentPractice.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Your practice history will appear here.
                </p>
              ) : (
                recentPractice.map((activity) => (
                  <div
                    key={activity.practiceId}
                    className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4 last:border-0"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-800">
                        {activity.chapter}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {activity.subject} · {activity.totalQuestions}{" "}
                        questions
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {getRelativeDate(activity.createdAt)} ·{" "}
                        {formatDuration(activity.practiceTimeMinutes)}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`rounded-lg px-3 py-2 text-sm font-bold ${
                          activity.accuracy >= 75
                            ? "bg-green-50 text-green-600"
                            : "bg-orange-50 text-orange-600"
                        }`}
                      >
                        {activity.accuracy}%
                      </span>

                      <p className="mt-2 text-xs text-slate-400">
                        {activity.correctAnswers} correct
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* DAILY GOAL */}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Today's Study Goal
              </h2>

              <CalendarDays className="text-purple-500" size={21} />
            </div>

            <div className="mt-5 rounded-xl bg-purple-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-purple-900">
                  Daily Progress
                </span>

                <span className="text-sm font-bold text-purple-700">
                  {todayGoal.completedHours} / {todayGoal.targetHours} Hours
                </span>
              </div>

              <div className="mt-3 h-3 overflow-hidden rounded-full bg-purple-100">
                <div
                  className="h-3 rounded-full bg-purple-600 transition-all"
                  style={{
                    width: `${Math.min(todayGoal.progressPercentage, 100)}%`,
                  }}
                />
              </div>

              <p className="mt-2 text-xs text-purple-700">
                {todayGoal.remainingHours} hours remaining. Keep going!
              </p>
            </div>

            <div className="mt-5 space-y-4">
              {todayGoal.tasks.length === 0 ? (
                <div className="py-8 text-center">
                  <CalendarDays
                    className="mx-auto text-slate-300"
                    size={30}
                  />
                  <p className="mt-3 text-sm text-slate-500">
                    No study tasks added for today.
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Your daily study plan will appear here.
                  </p>
                </div>
              ) : (
                todayGoal.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3"
                  >
                    <CheckCircle2
                      size={20}
                      className={
                        task.completed
                          ? "text-green-500"
                          : "text-slate-300"
                      }
                    />

                    <span
                      className={`flex-1 text-sm ${
                        task.completed
                          ? "text-slate-400 line-through"
                          : "font-medium text-slate-700"
                      }`}
                    >
                      {task.title}
                    </span>

                    <span className="text-xs text-slate-500">
                      {formatDuration(task.durationMinutes)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* MOTIVATIONAL FOOTER */}

        <div className="rounded-2xl bg-slate-900 p-6 text-white">
          <h2 className="text-lg font-bold">
            Your NEET Journey 🚀
          </h2>

          <p className="mt-2 text-sm text-slate-300">
            Consistency beats perfection. Learn from every mistake,
            revise your weak chapters and keep practicing.
          </p>
        </div>

      </div>
    </main>
  );
}
