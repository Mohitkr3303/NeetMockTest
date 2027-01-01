"use client";
import { ChangeEvent, useEffect, useState } from "react";
import axios from "axios";

type Question = {
  id: number;
  subject: string;
  difficulty: string;
  text: string;
  options: string[];
};
type Result = { score: number; total: number; correct: Record<number, number> };

const select =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900";
const button =
  "cursor-pointer rounded-lg bg-teal-700 px-5 py-2 font-medium text-white hover:bg-teal-800";
const levels: Record<string, string> = {
  easy: "bg-green-100 text-green-800",
  medium: "bg-amber-100 text-amber-800",
  hard: "bg-red-100 text-red-800",
};

const syllabus: Record<string, string> = {
  Physics:
    "Physics and Measurement;Kinematics;Laws of Motion;Work, Energy and Power;Rotational Motion;Gravitation;Properties of Solids and Liquids;Thermodynamics;Kinetic Theory of Gases;Oscillations and Waves;Electrostatics;Current Electricity;Magnetic Effects of Current and Magnetism;Electromagnetic Induction and Alternating Currents;Electromagnetic Waves;Optics;Dual Nature of Matter and Radiation;Atoms and Nuclei;Electronic Devices;Experimental Skills",
  Chemistry:
    "Some Basic Concepts in Chemistry;Atomic Structure;Chemical Bonding and Molecular Structure;Chemical Thermodynamics;Solutions;Equilibrium;Redox Reactions and Electrochemistry;Chemical Kinetics;Classification of Elements and Periodicity;p-Block Elements;d- and f-Block Elements;Coordination Compounds;Purification and Characterisation of Organic Compounds;Basic Principles of Organic Chemistry;Hydrocarbons;Organic Compounds Containing Halogens;Organic Compounds Containing Oxygen;Organic Compounds Containing Nitrogen;Biomolecules;Principles Related to Practical Chemistry",
  Biology:
    "The Living World;Biological Classification;Plant Kingdom;Animal Kingdom;Morphology of Flowering Plants;Anatomy of Flowering Plants;Structural Organisation in Animals;Cell: The Unit of Life;Biomolecules;Cell Cycle and Cell Division;Photosynthesis in Higher Plants;Respiration in Plants;Plant Growth and Development;Breathing and Exchange of Gases;Body Fluids and Circulation;Excretory Products and Their Elimination;Locomotion and Movement;Neural Control and Coordination;Chemical Coordination and Integration;Sexual Reproduction in Flowering Plants;Human Reproduction;Reproductive Health;Principles of Inheritance and Variation;Molecular Basis of Inheritance;Evolution;Human Health and Disease;Microbes in Human Welfare;Biotechnology: Principles and Processes;Biotechnology and Its Applications;Organisms and Populations;Ecosystem;Biodiversity and Conservation",
};

const errorText = (e: unknown) =>
  axios.isAxiosError(e)
    ? e.response?.data?.message || e.message
    : "Something went wrong";

const headings = ["Answer", "Steps", "Why others are wrong", "Remember"];

function Explanation({ text }: { text: string }) {
  const sections: { title: string; lines: string[] }[] = [];

  for (const raw of text.replace(/\*\*|^#+\s*/gm, "").split("\n")) {
    let line = raw.trim();
    const title = headings.find((h) =>
      line.toLowerCase().startsWith(`${h.toLowerCase()}:`),
    );
    if (title) {
      sections.push({ title, lines: [] });
      line = line.slice(title.length + 1).trim();
    }
    if (!line) continue;
    if (!sections.length) sections.push({ title: "", lines: [] });
    sections[sections.length - 1].lines.push(line);
  }

  return (
    <div className="mt-3 space-y-3 break-words rounded-xl border border-teal-200 bg-teal-50 p-3 text-[15px] leading-relaxed sm:p-4">
      {sections.map((s, i) => (
        <div
          key={i}
          className={
            s.title === "Answer" ? "rounded-lg bg-white p-3 font-semibold" : ""
          }
        >
          {s.title && (
            <h3 className="mb-1 text-sm font-bold text-teal-800">{s.title}</h3>
          )}
          {s.lines.map((l, n) => (
            <p key={n} className="mb-1.5 last:mb-0">
              {l}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}

function AskAI({ id }: { id: number }) {
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function ask() {
    if (answer) return setOpen(!open);
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.post<{ answer: string }>("/api/ask", { id });
      setAnswer(data.answer);
      setOpen(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={ask}
        disabled={loading}
        aria-expanded={open}
        className="min-h-11 w-full cursor-pointer rounded-lg border border-teal-700 px-4 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-50 sm:w-auto"
      >
        {loading
          ? "Thinking..."
          : !answer
            ? "Ask AI"
            : open
              ? "Hide answer"
              : "Show answer"}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {open && <Explanation text={answer} />}
    </div>
  );
}

export default function MockTest() {
  const [available, setAvailable] = useState<number | null>(null);
  const [filter, setFilter] = useState({
    chapter: "",
    difficulty: "",
    count: "20",
  });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [left, setLeft] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [subject, setSubject] = useState("All Subject");

  const fail = (e: unknown) => setMessage(errorText(e));
  const set = (e: ChangeEvent<HTMLSelectElement>) => {
    setMessage("");
    setFilter({
      ...filter,
      // switching chapter or level selects the maximum
      ...(e.target.name !== "count" && { count: "180" }),
      [e.target.name]: e.target.value,
    });
  };
  const running = questions.length > 0 && !result;

  // All chapters + all levels: every option. Otherwise: only what you really have
  const isAll = !filter.chapter && !filter.difficulty;
  const sizes = [10, 20, 45, 90, 180].filter(
    (n) => isAll || n < (available ?? 0),
  );
  if (!isAll && available && available <= 180) sizes.push(available);
  const count = sizes.includes(Number(filter.count))
    ? Number(filter.count)
    : (sizes[sizes.length - 1] ?? 0);

  // Ask the server for the count on every chapter or level change, and after each test
  useEffect(() => {
    if (running) return;
    const controller = new AbortController();
    setAvailable(null);
    axios
      .get<{ available: number }>("/api/test", {
        params: {
          meta: 1,
          chapter: filter.chapter,
          difficulty: filter.difficulty,
        },
        signal: controller.signal,
      })
      .then((r) => setAvailable(r.data.available))
      .catch((e) => {
        if (axios.isCancel(e)) return;
        setAvailable(0);
        fail(e);
      });
    return () => controller.abort();
  }, [filter.chapter, filter.difficulty, running]);

  useEffect(() => {
    if (!running) return;
    if (left <= 0) {
      submit();
      return;
    }
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left, running]);

  async function start() {
    setBusy(true);
    try {
      const { data } = await axios.get<Question[]>("/api/test", {
        params: { ...filter, count },
      });
      setPicked({});
      setResult(null);
      setLeft(data.length * 60);
      setQuestions(data);
      setMessage(data.length ? "" : "No questions match. Try another filter.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    try {
      const { data } = await axios.post<Result>("/api/test", {
        ids: questions.map((q) => q.id),
        picked,
      });
      setResult(data);
      setMessage("");
      window.scrollTo(0, 0);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  const style = (q: Question, n: number) => {
    if (result) {
      if (Number(result.correct?.[q.id]) === n) {
        return "border-green-600 bg-green-100";
      }

      return picked[q.id] === n
        ? "border-red-600 bg-red-100"
        : "border-gray-200";
    }

    return picked[q.id] === n
      ? "border-teal-700 bg-teal-50"
      : "border-gray-200 hover:bg-gray-50";
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-3xl font-bold">NEET mock test</h1>

        {!running && (
          <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:flex-wrap">
            <select
              name="chapter"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setFilter((prev) => ({
                  ...prev,
                  chapter: "",
                  count: "180",
                }));
                setMessage("");
              }}
              className={`${select} w-full sm:w-72`}
            >
              <option value="All Subject">All Subject</option>
              {Object.entries(syllabus).map(([subject, list]) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
            <select
              name="chapter"
              value={filter.chapter}
              onChange={set}
              className={`${select} w-full sm:w-72`}
            >
              <option value="">All chapters</option>

              {Object.entries(syllabus).map(([sub, list]) => {
                if (subject !== "All Subject" && subject !== sub) {
                  return null;
                }

                return (
                  <optgroup key={sub} label={sub}>
                    {list.split(";").map((chapter) => (
                      <option key={chapter} value={chapter}>
                        {chapter}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <select
              name="difficulty"
              value={filter.difficulty}
              onChange={set}
              className={select}
            >
              <option value="">All levels</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              name="count"
              value={count}
              onChange={set}
              className={select}
            >
              {!sizes.length && <option value={0}>0 questions</option>}
              {sizes.map((n) => (
                <option key={n} value={n}>
                  {isAll ? `Up to ${n}` : n === available ? `All ${n}` : n}{" "}
                  questions
                </option>
              ))}
            </select>
            <button
              onClick={start}
              disabled={busy || !available}
              className={`${button} disabled:opacity-50`}
            >
              Start test
            </button>
            <p className="w-full text-sm text-gray-600">
              {available === null
                ? "Checking questions..."
                : `${available} questions available`}
            </p>
          </div>
        )}

        {message && <p className="text-red-600">{message}</p>}
        {result && (
          <h2 className="rounded-xl bg-white p-4 text-2xl font-bold">
            Score: {result.score} / {result.total}
          </h2>
        )}
        {running && (
          <div className="sticky top-0 flex justify-between rounded-lg bg-teal-700 px-4 py-3 text-white">
            <span>
              Answered {Object.keys(picked).length} of {questions.length}
            </span>
            <span>
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
          </div>
        )}

        {questions.map((q, i) => (
          <div
            key={q.id}
            className="rounded-xl border border-gray-200 bg-white p-4"
          >
            <div className="flex items-start justify-between gap-2 text-sm text-gray-500">
              <span>{q.subject}</span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 capitalize ${levels[q.difficulty?.toLowerCase()] ?? "bg-gray-100"}`}
              >
                {q.difficulty}
              </span>
            </div>
            <p className="my-2 break-words font-semibold">
              {i + 1}. {q.text}
            </p>
            {q.options.map((o, n) => (
              <label
                key={n}
                className={`mt-2 flex cursor-pointer gap-3 rounded-lg border p-3 ${style(q, n)}`}
              >
                <input
                  type="radio"
                  name={`q${q.id}`}
                  disabled={!!result}
                  checked={picked[q.id] === n}
                  onChange={() =>
                    setPicked((prev) => ({
                      ...prev,
                      [q.id]: n,
                    }))
                  }
                />
                {o}
              </label>
            ))}
            <AskAI id={q.id} />
          </div>
        ))}

        {running && (
          <button
            onClick={submit}
            disabled={busy}
            className={`${button} disabled:opacity-50`}
          >
            Submit test
          </button>
        )}
      </div>
    </main>
  );
}
