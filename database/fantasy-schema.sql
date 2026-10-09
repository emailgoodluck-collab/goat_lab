CREATE TABLE IF NOT EXISTS fantasy_players (
    id text PRIMARY KEY,
    fpl_player_id integer NOT NULL UNIQUE,
    name text NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    position text NOT NULL CHECK (position IN ('GK', 'DEF', 'MID', 'FW')),
    team text NOT NULL,
    team_id integer NOT NULL,
    price numeric(5, 1) NOT NULL CHECK (price >= 0),
    selected_by_percent numeric(7, 3) NOT NULL DEFAULT 0,
    chance_of_playing_next integer,
    form numeric(7, 2) NOT NULL DEFAULT 0,
    points_per_game numeric(7, 2) NOT NULL DEFAULT 0,
    total_points integer NOT NULL DEFAULT 0,
    synced_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fantasy_squad_players (
    user_id text NOT NULL,
    player_id text NOT NULL REFERENCES fantasy_players(id) ON DELETE CASCADE,
    drafted_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, player_id),
    UNIQUE (player_id)
);

CREATE INDEX IF NOT EXISTS fantasy_squad_user_idx
    ON fantasy_squad_players (user_id);

CREATE TABLE IF NOT EXISTS fantasy_gameweek_picks (
    user_id text NOT NULL,
    gameweek_key text NOT NULL,
    player_ids text[] NOT NULL,
    starting_player_ids text[] NOT NULL,
    formation text NOT NULL,
    captain_id text NOT NULL REFERENCES fantasy_players(id),
    status text NOT NULL CHECK (status IN ('confirmed', 'unconfirmed')),
    confirmed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, gameweek_key)
);

CREATE INDEX IF NOT EXISTS fantasy_gameweek_picks_key_idx
    ON fantasy_gameweek_picks (gameweek_key);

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
