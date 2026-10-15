import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to initialize the Goal Diggers SQL registry.");
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(scriptDirectory, "../database/fantasy-schema.sql");
const schema = await readFile(schemaPath, "utf8");
const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
});

try {
    await pool.query(schema);
    console.log("Goal Diggers fantasy SQL schema is up to date.");
} finally {
    await pool.end();
}
