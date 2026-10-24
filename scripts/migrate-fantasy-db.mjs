import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_MIGRATION_URL?.trim();

if (!databaseUrl) {
    throw new Error("DATABASE_MIGRATION_URL is required to initialize the Goal Diggers SQL registry.");
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const fantasySchemaPath = path.resolve(scriptDirectory, "../database/fantasy-schema.sql");
const withdrawalSchemaPath = path.resolve(scriptDirectory, "../database/cashcore-withdrawal-worker.sql");
const fantasySchema = await readFile(fantasySchemaPath, "utf8");
const withdrawalSchema = await readFile(withdrawalSchemaPath, "utf8");
const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
});

try {
    await pool.query(fantasySchema);
    await pool.query(withdrawalSchema);
    console.log("Goal Diggers fantasy and withdrawal SQL schemas are up to date.");
} finally {
    await pool.end();
}
