-- Fantasy Football Draft Helper Database Schema
-- SQLite database for offline-first draft assistance

-- Enable foreign key constraints
PRAGMA foreign_keys = ON;

-- Players table - core player information
CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    position TEXT NOT NULL CHECK (position IN ('QB', 'RB', 'WR', 'TE', 'K', 'DST')),
    team TEXT NOT NULL,
    bye_week INTEGER NOT NULL CHECK (bye_week BETWEEN 1 AND 18),
    adp REAL NOT NULL DEFAULT 0,
    consensus_value REAL NOT NULL DEFAULT 0,
    injury_status TEXT NOT NULL DEFAULT 'healthy' CHECK (injury_status IN ('healthy', 'questionable', 'doubtful', 'out', 'ir', 'pup')),
    is_rookie BOOLEAN NOT NULL DEFAULT FALSE,
    years_experience INTEGER NOT NULL DEFAULT 0,
    last_updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_source TEXT NOT NULL DEFAULT 'sleeper' CHECK (data_source IN ('sleeper', 'espn', 'manual')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Player projections - season statistical projections
CREATE TABLE IF NOT EXISTS player_projections (
    player_id TEXT PRIMARY KEY,
    passing_yards REAL,
    passing_tds REAL,
    interceptions REAL,
    rushing_yards REAL,
    rushing_tds REAL,
    receptions REAL,
    receiving_yards REAL,
    receiving_tds REAL,
    fumbles REAL,
    fantasy_points REAL NOT NULL,
    games_played REAL NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- Historical player data - multi-season performance
CREATE TABLE IF NOT EXISTS player_historical_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    year INTEGER NOT NULL,
    fantasy_points REAL NOT NULL,
    games_played INTEGER NOT NULL,
    final_rank INTEGER,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(player_id, year)
);

-- Weekly stats - detailed week-by-week performance
CREATE TABLE IF NOT EXISTS weekly_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    week INTEGER NOT NULL CHECK (week BETWEEN 1 AND 18),
    year INTEGER NOT NULL,
    opponent TEXT NOT NULL,
    game_result TEXT CHECK (game_result IN ('W', 'L', 'T')),
    passing_yards REAL DEFAULT 0,
    passing_tds REAL DEFAULT 0,
    interceptions REAL DEFAULT 0,
    rushing_yards REAL DEFAULT 0,
    rushing_tds REAL DEFAULT 0,
    receptions REAL DEFAULT 0,
    receiving_yards REAL DEFAULT 0,
    receiving_tds REAL DEFAULT 0,
    fumbles REAL DEFAULT 0,
    fantasy_points REAL NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(player_id, week, year)
);

-- Draft state - current draft session information
CREATE TABLE IF NOT EXISTS draft_sessions (
    id TEXT PRIMARY KEY,
    league_name TEXT NOT NULL,
    draft_format TEXT NOT NULL CHECK (draft_format IN ('auction', 'snake')),
    team_count INTEGER NOT NULL CHECK (team_count BETWEEN 8 AND 16),
    budget INTEGER,
    current_pick INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    start_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_update DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- League scoring settings
CREATE TABLE IF NOT EXISTS league_scoring (
    draft_session_id TEXT PRIMARY KEY,
    passing_yards REAL NOT NULL DEFAULT 0.04,
    passing_tds REAL NOT NULL DEFAULT 4,
    interceptions REAL NOT NULL DEFAULT -2,
    rushing_yards REAL NOT NULL DEFAULT 0.1,
    rushing_tds REAL NOT NULL DEFAULT 6,
    receptions REAL NOT NULL DEFAULT 1,
    receiving_yards REAL NOT NULL DEFAULT 0.1,
    receiving_tds REAL NOT NULL DEFAULT 6,
    fumbles REAL NOT NULL DEFAULT -2,
    two_point_conversions REAL NOT NULL DEFAULT 2,
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE
);

-- Roster requirements for the league
CREATE TABLE IF NOT EXISTS roster_requirements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    position TEXT NOT NULL CHECK (position IN ('QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DST', 'BENCH', 'IR')),
    min_count INTEGER NOT NULL DEFAULT 0,
    max_count INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE
);

-- My team roster - current roster state
CREATE TABLE IF NOT EXISTS my_roster (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    roster_position TEXT NOT NULL CHECK (roster_position IN ('QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DST', 'BENCH', 'IR')),
    player_id TEXT,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    slot_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL
);

-- Draft picks - record of all picks made
CREATE TABLE IF NOT EXISTS draft_picks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    cost REAL NOT NULL,
    round INTEGER,
    pick_number INTEGER,
    is_my_pick BOOLEAN NOT NULL DEFAULT FALSE,
    timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- Watch list - players to keep an eye on
CREATE TABLE IF NOT EXISTS watch_list (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 1 CHECK (priority BETWEEN 1 AND 5),
    notes TEXT,
    added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(draft_session_id, player_id)
);

-- Data loading metadata - track when data was last refreshed
CREATE TABLE IF NOT EXISTS data_metadata (
    source TEXT PRIMARY KEY CHECK (source IN ('sleeper', 'espn')),
    last_updated DATETIME NOT NULL,
    player_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'loading', 'success', 'error')),
    error_message TEXT,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Performance indexes for common queries
CREATE INDEX IF NOT EXISTS idx_players_position ON players(position);
CREATE INDEX IF NOT EXISTS idx_players_team ON players(team);
CREATE INDEX IF NOT EXISTS idx_players_adp ON players(adp);
CREATE INDEX IF NOT EXISTS idx_players_consensus_value ON players(consensus_value);
CREATE INDEX IF NOT EXISTS idx_players_last_updated ON players(last_updated);

CREATE INDEX IF NOT EXISTS idx_projections_fantasy_points ON player_projections(fantasy_points DESC);

CREATE INDEX IF NOT EXISTS idx_historical_player_year ON player_historical_data(player_id, year);
CREATE INDEX IF NOT EXISTS idx_historical_year ON player_historical_data(year);

CREATE INDEX IF NOT EXISTS idx_weekly_stats_player_week ON weekly_stats(player_id, week, year);
CREATE INDEX IF NOT EXISTS idx_weekly_stats_week ON weekly_stats(week, year);

CREATE INDEX IF NOT EXISTS idx_draft_picks_session ON draft_picks(draft_session_id);
CREATE INDEX IF NOT EXISTS idx_draft_picks_player ON draft_picks(player_id);
CREATE INDEX IF NOT EXISTS idx_draft_picks_timestamp ON draft_picks(timestamp);

CREATE INDEX IF NOT EXISTS idx_watch_list_session ON watch_list(draft_session_id);
CREATE INDEX IF NOT EXISTS idx_watch_list_priority ON watch_list(priority);