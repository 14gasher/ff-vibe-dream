# Data Sources and Integration Strategy

## Data Architecture Overview

### Offline-First Design
The application operates in two distinct phases:
1. **Pre-Draft Setup**: Download and cache all player data
2. **Draft Execution**: Offline operation with Google Sheets sync only

## Data Sources

### 1. Google Sheets API (Primary - Live Data)
- **Endpoint**: `https://sheets.googleapis.com/v4/spreadsheets/`
- **Data Available**: 
  - Current auction values for all available players
  - Live draft picks and results
  - Historical draft data from previous years
  - League-specific player rankings and notes
- **Usage**: Real-time during draft for auction values and pick tracking
- **Authentication**: OAuth 2.0 or Service Account
- **Rate Limits**: 300 requests per minute per project

### 2. Sleeper API (Pre-Draft Data Loading)
- **Endpoint**: `https://api.sleeper.app/v1/`
- **Data Available**: Players, stats, projections, ADP
- **Usage**: Pre-draft data loading only
- **Pros**: Free, comprehensive, fantasy-focused
- **Cons**: Not used during actual draft

### 3. ESPN Fantasy API (Pre-Draft Data Loading)
- **Endpoint**: `https://fantasy.espn.com/apis/v3/games/ffl/`
- **Data Available**: Player stats, projections, rankings
- **Usage**: Supplementary pre-draft data
- **Pros**: Comprehensive historical data
- **Cons**: Unofficial API, not used during draft

### 4. FantasyData API (Pre-Draft Enhancement)
- **Endpoint**: `https://api.fantasydata.net/`
- **Data Available**: Professional projections, advanced metrics
- **Usage**: Enhanced projections for pre-draft analysis
- **Authentication**: API key (free tier available)

## Google Sheets Structure

### Main Auction Sheet
```
| Player Name | Position | Team | Bye | Current Value | Your Max | Notes | Status |
|-------------|----------|------|-----|---------------|----------|-------|--------|
| Josh Allen  | QB       | BUF  | 7   | $45          | $50      | Elite | Available |
| CMC         | RB       | SF   | 9   | $65          | $70      | Injury risk | Available |
```

### Draft Results Sheet
```
| Pick # | Team Owner | Player Name | Position | Price | Timestamp |
|--------|------------|-------------|----------|-------|-----------|
| 1      | John       | Josh Allen  | QB       | $47   | 2024-08-25 14:30 |
| 2      | Sarah      | CMC         | RB       | $68   | 2024-08-25 14:32 |
```

### Historical Data Sheets (Previous Years)
```
| Year | Player Name | Position | Draft Price | Final Rank | Value Score |
|------|-------------|----------|-------------|------------|-------------|
| 2023 | Josh Allen  | QB       | $42         | 3          | 8.5/10      |
| 2022 | Josh Allen  | QB       | $38         | 1          | 9.8/10      |
```

## Data Flow Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Pre-Draft     │    │   Draft Time    │    │   Post-Draft    │
│   Data Loading  │    │   Operation     │    │   Analysis      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ • Sleeper API   │    │ • Google Sheets │    │ • Update Sheets │
│ • ESPN API      │    │   (Live Sync)   │    │ • Export Results│
│ • FantasyData   │    │ • Local SQLite  │    │ • Historical    │
│ • Store in DB   │    │   (Offline)     │    │   Analysis      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Google Sheets API Integration

### Authentication Setup
```typescript
// Google Sheets API configuration
interface GoogleSheetsConfig {
  spreadsheetId: string;
  serviceAccountKey: string; // JSON key file path
  scopes: string[];
}

const sheetsConfig: GoogleSheetsConfig = {
  spreadsheetId: process.env.GOOGLE_SHEETS_ID!,
  serviceAccountKey: './config/service-account-key.json',
  scopes: ['https://www.googleapis.com/auth/spreadsheets']
};
```

### Sheet Operations
```typescript
class GoogleSheetsClient {
  async getAuctionValues(): Promise<AuctionValue[]>;
  async updatePlayerStatus(playerId: string, status: 'drafted' | 'available'): Promise<void>;
  async recordDraftPick(pick: DraftPick): Promise<void>;
  async getHistoricalData(years: number[]): Promise<HistoricalDraft[]>;
  async syncDraftState(draftState: DraftState): Promise<void>;
}
```

## Pre-Draft Data Loading Strategy

### 1. Player Database Creation
```bash
# Run before draft day
npm run data:load --season=2024

# Downloads and processes:
# - All NFL players from Sleeper API
# - Current season projections
# - Historical performance data
# - ADP and consensus rankings
# - Injury reports and news
```

### 2. Data Validation and Enrichment
```typescript
interface PreDraftDataLoad {
  players: Player[];           // ~2000+ NFL players
  projections: Projections[];  // Season projections
  adp: ADPData[];             // Average draft position
  historical: HistoricalData[]; // 3+ years of data
  injuries: InjuryReport[];    // Current injury status
}
```

### 3. Local Database Schema
```sql
-- Pre-loaded player data
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  position TEXT NOT NULL,
  team TEXT NOT NULL,
  bye_week INTEGER,
  projections JSON,
  historical_data JSON,
  adp REAL,
  injury_status TEXT,
  last_updated TIMESTAMP
);

-- Google Sheets sync data
CREATE TABLE auction_values (
  player_id TEXT PRIMARY KEY,
  current_value REAL,
  max_bid REAL,
  notes TEXT,
  status TEXT,
  last_synced TIMESTAMP,
  FOREIGN KEY (player_id) REFERENCES players(id)
);

-- Draft state tracking
CREATE TABLE draft_picks (
  pick_number INTEGER PRIMARY KEY,
  player_id TEXT,
  team_owner TEXT,
  price REAL,
  timestamp TIMESTAMP,
  synced_to_sheets BOOLEAN DEFAULT FALSE
);
```

## Offline Operation Requirements

### Data Completeness Check
```typescript
interface OfflineReadinessCheck {
  playersLoaded: boolean;
  projectionsComplete: boolean;
  historicalDataAvailable: boolean;
  googleSheetsAccessible: boolean;
  lastDataUpdate: Date;
  estimatedStaleness: number; // hours
}
```

### Sync Strategy During Draft
```typescript
class DraftSyncManager {
  // Sync every 30 seconds during draft
  private syncInterval = 30000;
  
  async syncAuctionValues(): Promise<void>;
  async pushDraftPicks(): Promise<void>;
  async handleSyncFailure(): Promise<void>;
  async getOfflineBackup(): Promise<DraftState>;
}
```

## Historical Data Integration

### Previous Years Analysis
```typescript
interface HistoricalAnalysis {
  playerTrends: {
    playerId: string;
    yearOverYearValue: number[];
    averageDraftPrice: number;
    valueConsistency: number;
  }[];
  
  positionTrends: {
    position: Position;
    priceInflation: number;
    scarcityTrends: number[];
  }[];
  
  leaguePatterns: {
    earlyRoundSpending: number[];
    positionDraftOrder: Position[];
    budgetAllocationPatterns: BudgetPattern[];
  };
}
```

## Implementation Priority

### Phase 1: Core Google Sheets Integration
1. Google Sheets API client implementation
2. Authentication and authorization setup
3. Basic read/write operations for auction values
4. Real-time sync during draft

### Phase 2: Pre-Draft Data Pipeline
1. Sleeper API integration for player data
2. ESPN API for supplementary data
3. Local SQLite database setup
4. Data validation and enrichment

### Phase 3: Historical Analysis
1. Previous years' data import
2. Trend analysis algorithms
3. Historical value predictions
4. League pattern recognition

### Phase 4: Offline Resilience
1. Comprehensive offline mode
2. Sync failure handling
3. Data backup and recovery
4. Manual data entry fallbacks