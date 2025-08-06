import {
  Position,
  InjuryStatus,
  DataSource,
  RiskLevel,
  ReasonType,
} from './enums.js';
import type { NFLTeam } from './enums.js';

/**
 * Player statistical projections for the season
 */
export interface PlayerProjections {
  /** Projected passing yards */
  passingYards?: number;
  /** Projected passing touchdowns */
  passingTDs?: number;
  /** Projected interceptions thrown */
  interceptions?: number;
  /** Projected rushing yards */
  rushingYards?: number;
  /** Projected rushing touchdowns */
  rushingTDs?: number;
  /** Projected receptions */
  receptions?: number;
  /** Projected receiving yards */
  receivingYards?: number;
  /** Projected receiving touchdowns */
  receivingTDs?: number;
  /** Projected fumbles */
  fumbles?: number;
  /** Total projected fantasy points */
  fantasyPoints: number;
  /** Projected games played */
  gamesPlayed: number;
}

export interface WeeklyStats extends PlayerProjections {
  week: number;
  opponent: NFLTeam;
  gameResult: 'W' | 'L' | 'T' | null;
}

export interface PlayerStats {
  weeklyStats: WeeklyStats[];
  seasonTotal: PlayerProjections;
}

export interface SeasonData {
  year: number;
  fantasyPoints: number;
  gamesPlayed: number;
  finalRank: number;
}

export interface HistoricalPlayerData {
  previousSeasons: SeasonData[];
  valueConsistency: number;
  trendDirection: 'rising' | 'falling' | 'stable';
}

export interface DraftPlayerData {
  status: 'available' | 'drafted';
  draftPrice?: number;
  draftTimestamp?: Date;
  notes?: string;
}

/**
 * Core player data model containing all information needed for draft decisions
 */
export interface Player {
  /** Unique player identifier */
  id: string;
  /** Player's full name */
  name: string;
  /** Player's position */
  position: Position;
  /** Player's NFL team */
  team: NFLTeam;
  /** Week number of team's bye week (1-18) */
  byeWeek: number;
  /** Season projections */
  projections: PlayerProjections;
  /** Historical and current season statistics */
  stats: PlayerStats;
  /** Multi-year historical performance data */
  historicalData: HistoricalPlayerData;
  /** Average Draft Position across platforms */
  adp: number;
  /** Expert consensus auction value */
  consensusValue: number;
  /** Draft-specific data and status */
  draftData: DraftPlayerData;
  /** Current injury status */
  injuryStatus: InjuryStatus;
  /** Whether this is the player's rookie season */
  isRookie: boolean;
  /** Number of years in the NFL */
  yearsExperience: number;
  /** When this player data was last updated */
  lastUpdated: Date;
  /** Source of the player data */
  dataSource: DataSource;
}

export interface ValueAnalysis {
  currentValue: number;
  projectedValue: number;
  valueOverReplacement: number;
  positionRank: number;
  tierRank: number;
  bargainScore: number;
}

export interface RiskFactor {
  type: 'injury' | 'age' | 'situation' | 'performance' | 'usage';
  level: RiskLevel;
  description: string;
}

export interface RiskAssessment {
  overall: RiskLevel;
  factors: RiskFactor[];
  injuryRisk: number;
  consistencyScore: number;
}

export interface RecommendationReason {
  type: ReasonType;
  description: string;
  impact: number;
}

/**
 * Complete player recommendation with scoring and analysis
 */
export interface PlayerRecommendation {
  /** The recommended player */
  player: Player;
  /** Overall recommendation score (0-100) */
  score: number;
  /** Detailed reasoning for the recommendation */
  reasoning: RecommendationReason[];
  /** Value analysis compared to alternatives */
  value: ValueAnalysis;
  /** Risk assessment for the player */
  risk: RiskAssessment;
  /** Similar players to consider as alternatives */
  alternatives: Player[];
}

export interface PlayerFilter {
  positions?: Position[];
  teams?: NFLTeam[];
  maxPrice?: number;
  minProjectedPoints?: number;
  injuryStatus?: InjuryStatus[];
  isAvailable?: boolean;
}

export interface SortOptions {
  field: keyof Player | 'projectedPoints' | 'value' | 'adp';
  direction: 'asc' | 'desc';
}
