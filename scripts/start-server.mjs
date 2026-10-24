import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(scriptDirectory, "..");
const migrationUrl = process.env.DATABASE_MIGRATION_URL?.trim();
const runtimeUrl = process.env.DATABASE_URL?.trim();
const withdrawalUrl = process.env.WITHDRAWAL_DATABASE_URL?.trim();

if (!migrationUrl || !runtimeUrl) {
    throw new Error("DATABASE_MIGRATION_URL and restricted DATABASE_URL are required to start the Fantasy API.");
}

let migrationUsername;
let runtimeUsername;
let withdrawalUsername;
try {
    migrationUsername = decodeURIComponent(new URL(migrationUrl).username);
    runtimeUsername = decodeURIComponent(new URL(runtimeUrl).username);
    if (withdrawalUrl) {
        withdrawalUsername = decodeURIComponent(new URL(withdrawalUrl).username);
    }
} catch {
    throw new Error("Database URLs must be valid PostgreSQL connection URLs.");
}
if (!migrationUsername || !runtimeUsername || migrationUsername === runtimeUsername) {
    throw new Error("DATABASE_URL must use a different restricted login from DATABASE_MIGRATION_URL.");
}
if (withdrawalUrl && (!withdrawalUsername
    || withdrawalUsername === migrationUsername
    || withdrawalUsername === runtimeUsername)) {
    throw new Error("WITHDRAWAL_DATABASE_URL must use a dedicated login separate from the Fantasy API and migration logins.");
}

const migration = spawnSync(
    process.execPath,
    [path.join(scriptDirectory, "migrate-fantasy-db.mjs")],
    { cwd: projectDirectory, stdio: "inherit", env: process.env },
);

if (migration.error) throw migration.error;
if (migration.status !== 0) {
    process.exit(migration.status ?? 1);
}

const runtimeEnvironment = { ...process.env };
delete runtimeEnvironment.DATABASE_MIGRATION_URL;

const server = spawn(
    process.execPath,
    [path.join(projectDirectory, "dist", "server.js")],
    { cwd: projectDirectory, stdio: "inherit", env: runtimeEnvironment },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
        if (!server.killed) server.kill(signal);
    });
}

server.on("error", (error) => {
    console.error("Failed to start the Fantasy API process:", error);
    process.exitCode = 1;
});
server.on("exit", (code, signal) => {
    process.exitCode = code ?? (signal ? 1 : 0);
});
