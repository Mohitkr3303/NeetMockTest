import { writeFileSync } from "node:fs";
import { prisma } from "../lib/prisma";
import redisConnection from "../lib/redis";

const CACHE_KEY = "project-4:all-questions";

async function main() {
  const redis = await redisConnection();

  const cached = await redis.get(CACHE_KEY);
  if (!cached) throw new Error("No data found in Redis");

  await redis.persist(CACHE_KEY); // stop it from expiring

  // Keep a file backup before touching the database
  writeFileSync("questions-backup.json", String(cached));

  const questions = JSON.parse(String(cached));
  console.log("Found in Redis:", questions.length);

  const result = await prisma.question.createMany({
    data: questions,
    skipDuplicates: true,
  });

  console.log("Inserted:", result.count);
  console.log("Total in database:", await prisma.question.count());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });