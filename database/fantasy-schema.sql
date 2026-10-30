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

CREATE TABLE IF NOT EXISTS fantasy_season_roster_locks (
    user_id text NOT NULL,
    season_key text NOT NULL,
    player_ids text[] NOT NULL,
    confirmed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, season_key)
);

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

CREATE TABLE IF NOT EXISTS fantasy_forum_posts (
    id text PRIMARY KEY,
    author_id text NOT NULL,
    author_name text NOT NULL,
    manager_rank integer,
    weekly_points integer,
    room text NOT NULL,
    text text NOT NULL,
    reply_count integer NOT NULL DEFAULT 0 CHECK (reply_count >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz
);

CREATE INDEX IF NOT EXISTS fantasy_forum_posts_created_idx
    ON fantasy_forum_posts (created_at DESC);

CREATE TABLE IF NOT EXISTS fantasy_forum_replies (
    id text PRIMARY KEY,
    post_id text NOT NULL REFERENCES fantasy_forum_posts(id) ON DELETE CASCADE,
    author_id text NOT NULL,
    author_name text NOT NULL,
    manager_rank integer,
    weekly_points integer,
    text text NOT NULL,
    mentions text[] NOT NULL DEFAULT '{}',
    reply_to_id text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fantasy_forum_replies_post_created_idx
    ON fantasy_forum_replies (post_id, created_at);

CREATE TABLE IF NOT EXISTS fantasy_user_profiles (
    user_id text PRIMARY KEY,
    display_name text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fantasy_user_progress (
    user_id text PRIMARY KEY,
    xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
    trust_score numeric(5, 2) NOT NULL DEFAULT 28 CHECK (trust_score >= 0 AND trust_score <= 100),
    arcade_state jsonb NOT NULL DEFAULT '{"score":0,"streak":0,"round":1,"answers":{}}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fantasy_user_progress_imports (
    user_id text NOT NULL,
    guest_id text NOT NULL,
    imported_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, guest_id)
);

CREATE TABLE IF NOT EXISTS fantasy_challenges (
    id text PRIMARY KEY,
    challenger_uid text NOT NULL,
    challenger_name text NOT NULL,
    target_uid text NOT NULL,
    target_name text NOT NULL,
    source_post_id text REFERENCES fantasy_forum_posts(id) ON DELETE SET NULL,
    status text NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
    gameweek integer,
    gameweek_name text,
    challenger_lineup jsonb,
    target_lineup jsonb,
    final_score jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    responded_at timestamptz,
    finalized_at timestamptz
);

CREATE INDEX IF NOT EXISTS fantasy_challenges_challenger_created_idx
    ON fantasy_challenges (challenger_uid, created_at DESC);

CREATE INDEX IF NOT EXISTS fantasy_challenges_target_created_idx
    ON fantasy_challenges (target_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS fantasy_engagement_events (
    user_id text NOT NULL,
    event_type text NOT NULL CHECK (event_type IN (
        'forum_post',
        'forum_reply',
        'challenge_created',
        'challenge_responded'
    )),
    reference_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, event_type, reference_id)
);

CREATE INDEX IF NOT EXISTS fantasy_engagement_user_created_idx
    ON fantasy_engagement_events (user_id, created_at DESC);
