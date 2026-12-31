// Run: npx tsx --env-file=.env prisma/generate.mts
import { prisma } from "../lib/prisma"; // same client your app uses

const syllabus: Record<string, string> = {
  Physics: "Physics and Measurement;Kinematics;Laws of Motion;Work, Energy and Power;Rotational Motion;Gravitation;Properties of Solids and Liquids;Thermodynamics;Kinetic Theory of Gases;Oscillations and Waves;Electrostatics;Current Electricity;Magnetic Effects of Current and Magnetism;Electromagnetic Induction and Alternating Currents;Electromagnetic Waves;Optics;Dual Nature of Matter and Radiation;Atoms and Nuclei;Electronic Devices;Experimental Skills",
  Chemistry: "Some Basic Concepts in Chemistry;Atomic Structure;Chemical Bonding and Molecular Structure;Chemical Thermodynamics;Solutions;Equilibrium;Redox Reactions and Electrochemistry;Chemical Kinetics;Classification of Elements and Periodicity;p-Block Elements;d- and f-Block Elements;Coordination Compounds;Purification and Characterisation of Organic Compounds;Basic Principles of Organic Chemistry;Hydrocarbons;Organic Compounds Containing Halogens;Organic Compounds Containing Oxygen;Organic Compounds Containing Nitrogen;Biomolecules;Principles Related to Practical Chemistry",
  Biology: "The Living World;Biological Classification;Plant Kingdom;Animal Kingdom;Morphology of Flowering Plants;Anatomy of Flowering Plants;Structural Organisation in Animals;Cell: The Unit of Life;Biomolecules;Cell Cycle and Cell Division;Photosynthesis in Higher Plants;Respiration in Plants;Plant Growth and Development;Breathing and Exchange of Gases;Body Fluids and Circulation;Excretory Products and Their Elimination;Locomotion and Movement;Neural Control and Coordination;Chemical Coordination and Integration;Sexual Reproduction in Flowering Plants;Human Reproduction;Reproductive Health;Principles of Inheritance and Variation;Molecular Basis of Inheritance;Evolution;Human Health and Disease;Microbes in Human Welfare;Biotechnology: Principles and Processes;Biotechnology and Its Applications;Organisms and Populations;Ecosystem;Biodiversity and Conservation",
};

type Item = { text: string; options: string[]; answer: number };

async function ask(prompt: string): Promise<Item[]> {
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );
  if (res.status === 429) throw new Error("LIMIT");
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return JSON.parse(data.candidates[0].content.parts[0].text);
}

async function main() {
  for (const [subject, list] of Object.entries(syllabus)) {
    for (const chapter of list.split(";")) {
      for (const difficulty of ["easy", "medium", "hard"]) {
        for (let tries = 0; tries < 5; tries++) {
          const have = await prisma.question.count({ where: { subject, chapter, difficulty } });
          if (have >= 50) break;
          try {
            const items = await ask(
              `Write ${Math.min(25, 50 - have)} original ${difficulty} NEET UG MCQs for ${subject}, unit "${chapter}", ` +
              `based on NCERT. Cover different subtopics (set ${tries + 1}). Return a JSON array of ` +
              `{"text": string, "options": [4 strings], "answer": index 0-3 of the only correct option}.`,
            );
            const data = items
              .filter((q) => q.text && q.options?.length === 4 && [0, 1, 2, 3].includes(q.answer))
              .map(({ text, options, answer }) => ({ subject, chapter, difficulty, text, options, answer }));
            await prisma.question.createMany({ data, skipDuplicates: true });
            console.log(subject, chapter, difficulty, "had", have, "got", data.length);
          } catch (error) {
            if ((error as Error).message === "LIMIT") {
              console.log("Limit reached. Run again later; it continues from here.");
              return;
            }
            console.error((error as Error).message);
            await new Promise((r) => setTimeout(r, 60000)); // wait 1 minute
          }
          await new Promise((r) => setTimeout(r, 7000));
        }
      }
    }
  }
}

main().finally(() => prisma.$disconnect());
