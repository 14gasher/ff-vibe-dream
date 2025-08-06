# Database Schema

The Fantasy Football Draft Helper uses SQLite as its local database for offline-first functionality. This document describes the complete database schema and relationships.

## Overview

The database is designed to support:

- **Offline Operation**: All data cached locally for draft-time use
- **Multiple Draft Sessions**: Support for different leagues and formats
- **Historical Tracking**: Multi-season player performance data
- **Real-time Draft Management**: Live draft state and recommendations

**Schema File**: `src/database/schema.sql`

## Core Tables

### Players Table

Stores core player information from external APIs.

```sql
CREATE TABLE players (
    id TEXT PRIMARY KEY,                    -- Unique player identifier
    name TEXT NOT NULL,                     -- Full player name
    position TEXT NOT NULL,                 -- QB, RB, WR, TE, K, DST
    team TEXT NOT NULL,                     -- NFL team abbreviation
    bye_week INTEGER NOT NULL,              -- Bye week (1-18)
    adp REAL NOT NULL DEFAULT 0,           -- Average Draft Position
    consensus_value REAL NOT NULL DEFAULT 0, -- Consensus auction value
    injury_status TEXT NOT NULL DEFAULT 'healthy', -- Current injury status
    is_rookie BOOLEAN NOT NULL DEFAULT FALSE, -- First-year player flag
    years_experience INTEGER NOT NULL DEFAULT 0, -- NFL experience
    last_updated DATETIME NOT NULL,         -- Data freshness timestamp
    data_source TEXT NOT NULL DEFAULT 'sleeper', -- Source API
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**Key Features**:

- Supports all fantasy-relevant positions
- Tracks injury status for draft decisions
- Maintains data source for debugging
- Indexed on position, team, ADP, and value for fast queries

### Player Projections Table

Season-long statistical projections for all players.

```sql
CREATE TABLE player_projections (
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
    fantasy_points REAL NOT NULL,          -- Total projected points
    games_played REAL NOT NULL,            -- Expected games played
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);
```

**Usage**: Powers the recommendation engine's value calculations.

### Historical Player Data Table

Multi-season performance tracking for trend analysis.

```sql
CREATE TABLE player_historical_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    year INTEGER NOT NULL,
    fantasy_points REAL NOT NULL,
    games_played INTEGER NOT NULL,
    final_rank INTEGER,                    -- End-of-season positional rank
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(player_id, year)
);
```

**Usage**: Identifies player trends and consistency for risk assessment.

### Weekly Stats Table

Detailed week-by-week performance data.

```sql
CREATE TABLE weekly_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    week INTEGER NOT NULL CHECK (week BETWEEN 1 AND 18),
    year INTEGER NOT NULL,
    opponent TEXT NOT NULL,
    game_result TEXT CHECK (game_result IN ('W', 'L', 'T')),
    -- Statistical categories...
    fantasy_points REAL NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(player_id, week, year)
);
```

**Usage**: Supports matchup analysis and consistency metrics.

## Draft Management Tables

### Draft Sessions Table

Tracks individual draft sessions and league settings.

```sql
CREATE TABLE draft_sessions (
    id TEXT PRIMARY KEY,
    league_name TEXT NOT NULL,
    draft_format TEXT NOT NULL CHECK (draft_format IN ('auction', 'snake')),
    team_count INTEGER NOT NULL CHECK (team_count BETWEEN 8 AND 16),
    budget INTEGER,                        -- Auction budget (null for snake)
    current_pick INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    start_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_update DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### League Scoring Table

Customizable scoring settings per draft session.

```sql
CREATE TABLE league_scoring (
    draft_session_id TEXT PRIMARY KEY,
    passing_yards REAL NOT NULL DEFAULT 0.04,
    passing_tds REAL NOT NULL DEFAULT 4,
    interceptions REAL NOT NULL DEFAULT -2,
    rushing_yards REAL NOT NULL DEFAULT 0.1,
    rushing_tds REAL NOT NULL DEFAULT 6,
    receptions REAL NOT NULL DEFAULT 1,     -- PPR scoring
    receiving_yards REAL NOT NULL DEFAULT 0.1,
    receiving_tds REAL NOT NULL DEFAULT 6,
    fumbles REAL NOT NULL DEFAULT -2,
    two_point_conversions REAL NOT NULL DEFAULT 2,
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE
);
```

**Usage**: Adjusts player values based on league scoring system.

### Roster Requirements Table

Defines roster composition rules for each league.

```sql
CREATE TABLE roster_requirements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    position TEXT NOT NULL,               -- QB, RB, WR, TE, FLEX, K, DST, BENCH, IR
    min_count INTEGER NOT NULL DEFAULT 0, -- Minimum required
    max_count INTEGER NOT NULL DEFAULT 1, -- Maximum allowed
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE
);
```

**Example Configuration**:

- QB: min=1, max=2
- RB: min=2, max=4
- WR: min=2, max=4
- FLEX: min=1, max=1
- BENCH: min=6, max=6

### My Roster Table

Tracks the user's current roster state during drafts.

```sql
CREATE TABLE my_roster (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    roster_position TEXT NOT NULL,        -- Starting position or BENCH
    player_id TEXT,                       -- NULL for empty slots
    is_locked BOOLEAN NOT NULL DEFAULT FALSE, -- Prevent accidental changes
    slot_order INTEGER NOT NULL DEFAULT 0, -- Display order
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL
);
```

### Draft Picks Table

Complete record of all picks made during the draft.

```sql
CREATE TABLE draft_picks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_session_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    cost REAL NOT NULL,                   -- Draft cost (pick number for snake)
    round INTEGER,                        -- Draft round
    pick_number INTEGER,                  -- Overall pick number
    is_my_pick BOOLEAN NOT NULL DEFAULT FALSE, -- User's pick vs others
    timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,                          -- Optional pick notes
    FOREIGN KEY (draft_session_id) REFERENCES draft_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);
```

**Usage**:

- Tracks draft history for analysis
- Removes drafted players from available pool
- Calculates remaining budget and roster needs

### Watch List Table

Players the user wants to monitor during the draft.

```sql
CREATE TABLE watch_list (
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
```

## Metadata Tables

### Data Metadata Table

Tracks data loading status and freshness.

```sql
CREATE TABLE data_metadata (
    source TEXT PRIMARY KEY CHECK (source IN ('sleeper', 'espn')),
    last_updated DATETIME NOT NULL,
    player_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    error_message TEXT,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**Usage**: Determines when data refresh is needed.

## Indexes

Performance indexes for common query patterns:

```sql
-- Player lookups
CREATE INDEX idx_players_position ON players(position);
CREATE INDEX idx_players_team ON players(team);
CREATE INDEX idx_players_adp ON players(adp);
CREATE INDEX idx_players_consensus_value ON players(consensus_value);

-- Projections sorting
CREATE INDEX idx_projections_fantasy_points ON player_projections(fantasy_points DESC);

-- Historical data queries
CREATE INDEX idx_historical_player_year ON player_historical_data(player_id, year);

-- Weekly stats lookups
CREATE INDEX idx_weekly_stats_player_week ON weekly_stats(player_id, week, year);

-- Draft management
CREATE INDEX idx_draft_picks_session ON draft_picks(draft_session_id);
CREATE INDEX idx_draft_picks_timestamp ON draft_picks(timestamp);
```

## Database Operations

### Initialization

The database is initialized by the `DatabaseService` class:

```typescript
// src/database/database.ts
export class DatabaseService {
  private static instance: DatabaseService;
  private db: Database;

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }
}
```

### Common Queries

#### Get Available Players

```sql
SELECT p.*, proj.fantasy_points
FROM players p
LEFT JOIN player_projections proj ON p.id = proj.player_id
WHERE p.id NOT IN (
  SELECT player_id FROM draft_picks
  WHERE draft_session_id = ?
)
ORDER BY p.consensus_value DESC;
```

#### Get Roster Needs

```sql
SELECT rr.position, rr.min_count,
       COUNT(mr.player_id) as current_count
FROM roster_requirements rr
LEFT JOIN my_roster mr ON rr.position = mr.roster_position
  AND mr.draft_session_id = rr.draft_session_id
WHERE rr.draft_session_id = ?
GROUP BY rr.position, rr.min_count
HAVING current_count < rr.min_count;
```

#### Get Draft History

```sql
SELECT dp.*, p.name, p.position, p.team
FROM draft_picks dp
JOIN players p ON dp.player_id = p.id
WHERE dp.draft_session_id = ?
ORDER BY dp.timestamp;
```

## Data Integrity

### Foreign Key Constraints

- Enabled with `PRAGMA foreign_keys = ON`
- Cascading deletes for related data
- SET NULL for optional references

### Check Constraints

- Position validation
- Draft format validation
- Numeric range validation
- Status enumeration validation

### Unique Constraints

- Prevent duplicate historical data
- Ensure unique watch list entries
- Maintain data consistency

## Backup and Recovery

### Automatic Backups

The application creates automatic backups in `data/backups/` before major operations.

### Manual Backup

```bash
cp data/fantasy-football.db data/backups/backup-$(date +%Y%m%d).db
```

### Recovery

Simply restore a backup file to `data/fantasy-football.db` and restart the application.

## Performance Considerations

- **Indexes**: Comprehensive indexing for common queries
- **Batch Operations**: Use transactions for bulk inserts
- **Query Optimization**: Avoid N+1 queries with JOINs
- **Data Pruning**: Regular cleanup of old draft sessions

## Future Schema Changes

Planned enhancements:

- **Trade Tracking**: Record mid-draft trades
- **Mock Draft History**: Save practice draft results
- **Custom Rankings**: User-defined player rankings
- **League Templates**: Reusable league configurations
