import pg from "pg";
import { selectRecentCompletedGameweeks } from "../dist/fantasy-scoring.js";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to import historical FPL scores.");
}

async function fetchJson(url) {
    const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
        throw new Error(`FPL endpoint returned HTTP ${response.status}: ${url}`);
    }
    return response.json();
}

const bootstrap = await fetchJson("https://fantasy.premierleague.com/api/bootstrap-static/");
if (!Array.isArray(bootstrap.events)) {
    throw new Error("FPL bootstrap response is missing events.");
}
const gameweeks = selectRecentCompletedGameweeks(bootstrap.events, 5);

const imports = await Promise.all(gameweeks.map(async (event) => {
    const live = await fetchJson(`https://fantasy.premierleague.com/api/event/${event.id}/live/`);
    if (!Array.isArray(live.elements) || live.elements.length === 0) {
        throw new Error(`FPL Gameweek ${event.id} returned no player scores.`);
    }
    const seen = new Set();
    const rows = live.elements.map((element) => {
        const playerId = Number(element.id);
        const points = Number(element.stats?.total_points);
        if (!Number.isSafeInteger(playerId) || playerId < 1 || !Number.isSafeInteger(points) || seen.has(playerId)) {
            throw new Error(`FPL Gameweek ${event.id} contains invalid or duplicate player scoring data.`);
        }
        seen.add(playerId);
        return { gameweek: event.id, gameweekName: event.name, playerId, points };
    });
    return { event, rows };
}));

const schema = `
    CREATE TABLE IF NOT EXISTS fpl_gameweek_player_scores (
        gameweek integer NOT NULL CHECK (gameweek > 0),
        gameweek_name text NOT NULL,
        fpl_player_id integer NOT NULL CHECK (fpl_player_id > 0),
        total_points integer NOT NULL,
        imported_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (gameweek, fpl_player_id)
    );
    CREATE INDEX IF NOT EXISTS fpl_gameweek_player_scores_player_idx
        ON fpl_gameweek_player_scores (fpl_player_id, gameweek);
`;
const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    connectionTimeoutMillis: 5_000,
    max: 2,
});

let client;
try {
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query(schema);
    for (const { rows } of imports) {
        for (let offset = 0; offset < rows.length; offset += 500) {
            const batch = rows.slice(offset, offset + 500);
            const values = [];
            const parameters = [];
            for (const row of batch) {
                const start = parameters.length;
                parameters.push(row.gameweek, row.gameweekName, row.playerId, row.points);
                values.push(`($${start + 1}, $${start + 2}, $${start + 3}, $${start + 4}, now())`);
            }
            await client.query(
                `INSERT INTO fpl_gameweek_player_scores
                    (gameweek, gameweek_name, fpl_player_id, total_points, imported_at)
                 VALUES ${values.join(", ")}
                 ON CONFLICT (gameweek, fpl_player_id) DO UPDATE SET
                    gameweek_name = EXCLUDED.gameweek_name,
                    total_points = EXCLUDED.total_points,
                    imported_at = EXCLUDED.imported_at`,
                parameters,
            );
        }
    }
    await client.query("COMMIT");
    for (const { event, rows } of imports) {
        console.log(`Imported ${rows.length} official player scores for ${event.name} (GW${event.id}).`);
    }
} catch (error) {
    if (client) {
        await client.query("ROLLBACK").catch((rollbackError) => {
            console.error("Failed to roll back historical score import:", rollbackError);
        });
    }
    throw error;
} finally {
    client?.release();
    await pool.end();
}
