# Data Models and TypeScript Interfaces

## Core Data Models

### Player Model
```typescript
interface Player {
  id: string;
  name: string;
  position: Position;
  team: NFLTeam;
  byeWeek: number;
  
  // Pre-loaded season data
  projections: PlayerProjections;
  stats: PlayerStats;
  historicalData: HistoricalPlayerData;
  
  // Market data (from APIs)
  adp: number; // Average Draft Position
  consensusValue: number; // Expert consensus auction value
  
  // Draft data
  draftData: DraftPlayerData;
  
  // Status information
  injuryStatus: InjuryStatus;
  isRookie: boolean;
  yearsExperience: number;
  
  // Metadata
  lastUpdated: Date;
  dataSource: DataSource;
}

interface DraftPlayerData {
  status: 'available' | 'drafted';
  draftPrice?: number; // Actual draft price if drafted
  draftTimestamp?: Date;
  notes?: string; // Personal notes
}

interface HistoricalPlayerData {
  previousSeasons: SeasonData[];
  valueConsistency: number; // 0-10 scale
  trendDirection: 'rising' | 'falling' | 'stable';
}

interface SeasonData {
  year: number;
  fantasyPoints: number;
  gamesPlayed: number;
  finalRank: number; // End of season rank at position
}

interface PlayerProjections {
  passingYards?: number;
  passingTDs?: number;
  interceptions?: number;
  rushingYards?: number;
  rushingTDs?: number;
  receptions?: number;
  receivingYards?: number;
  receivingTDs?: number;
  fumbles?: number;
  fantasyPoints: number;
  gamesPlayed: number;
}

interface PlayerStats {
  // Same structure as projections but for actual stats
  // Includes weekly breakdown
  weeklyStats: WeeklyStats[];
  seasonTotal: PlayerProjections;
}

interface WeeklyStats extends PlayerProjections {
  week: number;
  opponent: NFLTeam;
  gameResult: 'W' | 'L' | 'T' | null;
}
```

### Team and Roster Models
```typescript
interface MyTeam {
  name: string;
  budget: BudgetInfo;
  roster: RosterSlot[];
  draftHistory: DraftPick[];
}

interface RosterSlot {
  position: RosterPosition;
  player: Player | null;
  isLocked: boolean; // For auction drafts
}

interface BudgetInfo {
  total: number;
  spent: number;
  remaining: number;
  projectedSpend: number; // Based on remaining roster needs
}

interface DraftPick {
  player: Player;
  cost: number;
  timestamp: Date;
  round?: number; // For snake drafts
  pickNumber?: number;
}
```

### League Configuration
```typescript
interface LeagueSettings {
  name: string;
  format: DraftFormat;
  scoringSystem: ScoringSystem;
  rosterSettings: RosterSettings;
  budget?: number; // For auction leagues
  teamCount: number;
}

interface RosterSettings {
  positions: RosterRequirement[];
  benchSize: number;
  irSlots: number;
  totalRosterSize: number;
}

interface RosterRequirement {
  position: RosterPosition;
  min: number;
  max: number;
}

interface ScoringSystem {
  passing: {
    yards: number; // Points per yard
    touchdowns: number;
    interceptions: number;
  };
  rushing: {
    yards: number;
    touchdowns: number;
  };
  receiving: {
    receptions: number; // PPR value
    yards: number;
    touchdowns: number;
  };
  misc: {
    fumbles: number;
    twoPointConversions: number;
  };
}
```

### Recommendation Models
```typescript
interface PlayerRecommendation {
  player: Player;
  score: number; // Overall recommendation score (0-100)
  reasoning: RecommendationReason[];
  value: ValueAnalysis;
  risk: RiskAssessment;
  alternatives: Player[]; // Similar players to consider
}

interface RecommendationReason {
  type: ReasonType;
  description: string;
  impact: number; // How much this affects the score (-10 to +10)
}

interface ValueAnalysis {
  currentValue: number;
  projectedValue: number;
  valueOverReplacement: number; // VORP
  positionRank: number;
  tierRank: number;
  bargainScore: number; // How good of a deal this is
}

interface RiskAssessment {
  overall: RiskLevel;
  factors: RiskFactor[];
  injuryRisk: number; // 0-10 scale
  consistencyScore: number; // Based on weekly variance
}

interface RiskFactor {
  type: 'injury' | 'age' | 'situation' | 'performance' | 'usage';
  level: RiskLevel;
  description: string;
}
```

### Draft State Models
```typescript
interface DraftState {
  league: LeagueSettings;
  myTeam: MyTeam;
  currentPick: number;
  isActive: boolean;
  
  // Available players (filtered from preloaded data)
  availablePlayers: Player[];
  draftedPlayers: Player[];
  
  // Market state
  positionScarcity: PositionScarcity[];
  
  // Recommendations
  topRecommendations: PlayerRecommendation[];
  watchList: Player[];
  
  // Metadata
  startTime: Date;
  lastUpdate: Date;
}

interface PositionScarcity {
  position: Position;
  totalAvailable: number;
  qualityAvailable: number; // Players above replacement level
  scarcityScore: number; // 0-10, higher = more scarce
  nextTierDropoff: number; // Picks until next quality tier
}

// Removed BudgetDistribution - not needed for single user
```

## Enums and Constants

```typescript
enum Position {
  QB = 'QB',
  RB = 'RB',
  WR = 'WR',
  TE = 'TE',
  K = 'K',
  DST = 'DST'
}

enum RosterPosition {
  QB = 'QB',
  RB = 'RB',
  WR = 'WR',
  TE = 'TE',
  FLEX = 'FLEX', // RB/WR/TE
  SUPERFLEX = 'SUPERFLEX', // QB/RB/WR/TE
  K = 'K',
  DST = 'DST',
  BENCH = 'BENCH',
  IR = 'IR'
}

enum DraftFormat {
  SNAKE = 'snake',
  AUCTION = 'auction',
  LINEAR = 'linear'
}

enum InjuryStatus {
  HEALTHY = 'healthy',
  QUESTIONABLE = 'questionable',
  DOUBTFUL = 'doubtful',
  OUT = 'out',
  IR = 'ir',
  PUP = 'pup'
}

enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  VERY_HIGH = 'very_high'
}

enum ReasonType {
  VALUE = 'value',
  NEED = 'need',
  SCARCITY = 'scarcity',
  UPSIDE = 'upside',
  SAFETY = 'safety',
  TIER_BREAK = 'tier_break',
  BUDGET = 'budget'
}

enum DataSource {
  SLEEPER = 'sleeper',
  ESPN = 'espn',
  YAHOO = 'yahoo',
  FANTASY_DATA = 'fantasy_data',
  MANUAL = 'manual'
}
```

## Utility Types

```typescript
// API Response wrappers
interface ApiResponse<T> {
  data: T;
  success: boolean;
  error?: string;
  timestamp: Date;
  source: DataSource;
}

// Configuration types
interface AppConfig {
  apiKeys: Record<DataSource, string>;
  cacheSettings: CacheConfig;
  defaultLeagueSettings: Partial<LeagueSettings>;
  updateIntervals: UpdateIntervals;
}

interface CacheConfig {
  playerDataTTL: number; // Time to live in minutes
  projectionsTTL: number;
  adpTTL: number;
  maxCacheSize: number;
}

interface UpdateIntervals {
  playerData: number; // Minutes between updates
  projections: number;
  adp: number;
  injuryReports: number;
}

// Search and filter types
interface PlayerFilter {
  positions?: Position[];
  teams?: NFLTeam[];
  maxPrice?: number;
  minProjectedPoints?: number;
  injuryStatus?: InjuryStatus[];
  isAvailable?: boolean;
}

interface SortOptions {
  field: keyof Player | 'projectedPoints' | 'value' | 'adp';
  direction: 'asc' | 'desc';
}
```

## Data Validation Schemas

```typescript
// Using Zod for runtime validation
import { z } from 'zod';

const PlayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: z.nativeEnum(Position),
  team: z.string(),
  byeWeek: z.number().min(1).max(18),
  projections: z.object({
    fantasyPoints: z.number(),
    gamesPlayed: z.number().min(0).max(17)
  }),
  adp: z.number().positive(),
  auctionValue: z.number().positive(),
  injuryStatus: z.nativeEnum(InjuryStatus),
  lastUpdated: z.date()
});

const LeagueSettingsSchema = z.object({
  id: z.string(),
  name: z.string(),
  format: z.nativeEnum(DraftFormat),
  scoringSystem: z.object({
    passing: z.object({
      yards: z.number(),
      touchdowns: z.number(),
      interceptions: z.number()
    }),
    // ... other scoring settings
  }),
  budget: z.number().positive().optional()
});

// Export types inferred from schemas
export type ValidatedPlayer = z.infer<typeof PlayerSchema>;
export type ValidatedLeagueSettings = z.infer<typeof LeagueSettingsSchema>;
```

## Local Data Export Models

### Export Configuration
```typescript
interface ExportConfig {
  format: 'json' | 'csv';
  includeProjections: boolean;
  includeHistorical: boolean;
}
```

### Export Data Models
```typescript
interface DraftExport {
  draftState: DraftState;
  finalRoster: Player[];
  draftSummary: DraftSummary;
  exportTimestamp: Date;
}

interface DraftSummary {
  totalSpent: number;
  averageCost: number;
  positionBreakdown: Record<Position, number>;
  valueScore: number;
}
```

### Local Data Models
```typescript
interface PreloadedData {
  players: Player[];
  projections: Record<string, PlayerProjections>;
  historicalData: Record<string, HistoricalPlayerData>;
  adpData: Record<string, number>;
  injuryReports: InjuryReport[];
  
  // Metadata
  loadTimestamp: Date;
  season: number;
  dataVersion: string;
  sources: DataSource[];
}

interface LocalBackup {
  draftState: DraftState;
  manualOverrides: ManualOverride[];
  backupTimestamp: Date;
}

interface ManualOverride {
  playerId: string;
  field: keyof Player;
  originalValue: any;
  overrideValue: any;
  reason: string;
  timestamp: Date;
}
```