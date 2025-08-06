/**
 * Fantasy football player positions
 */
export enum Position {
  /** Quarterback */
  QB = 'QB',
  /** Running Back */
  RB = 'RB',
  /** Wide Receiver */
  WR = 'WR',
  /** Tight End */
  TE = 'TE',
  /** Kicker */
  K = 'K',
  /** Defense/Special Teams */
  DST = 'DST',
}

/**
 * Roster slot positions including flex positions
 */
export enum RosterPosition {
  /** Quarterback */
  QB = 'QB',
  /** Running Back */
  RB = 'RB',
  /** Wide Receiver */
  WR = 'WR',
  /** Tight End */
  TE = 'TE',
  /** Flex position (RB/WR/TE) */
  FLEX = 'FLEX',
  /** Super flex position (QB/RB/WR/TE) */
  SUPERFLEX = 'SUPERFLEX',
  /** Kicker */
  K = 'K',
  /** Defense/Special Teams */
  DST = 'DST',
  /** Bench slot */
  BENCH = 'BENCH',
  /** Injured Reserve slot */
  IR = 'IR',
}

/**
 * Draft format types
 */
export enum DraftFormat {
  /** Snake draft with alternating pick order */
  SNAKE = 'snake',
  /** Auction draft with bidding */
  AUCTION = 'auction',
  /** Linear draft with same pick order each round */
  LINEAR = 'linear',
}

export enum InjuryStatus {
  HEALTHY = 'healthy',
  QUESTIONABLE = 'questionable',
  DOUBTFUL = 'doubtful',
  OUT = 'out',
  IR = 'ir',
  PUP = 'pup',
}

export enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  VERY_HIGH = 'very_high',
}

export enum ReasonType {
  VALUE = 'value',
  NEED = 'need',
  SCARCITY = 'scarcity',
  UPSIDE = 'upside',
  SAFETY = 'safety',
  TIER_BREAK = 'tier_break',
  BUDGET = 'budget',
}

export enum DataSource {
  SLEEPER = 'sleeper',
  ESPN = 'espn',
  YAHOO = 'yahoo',
  FANTASY_DATA = 'fantasy_data',
  MANUAL = 'manual',
}

/**
 * NFL team identifier (e.g., 'KC', 'BUF', 'TB')
 */
export type NFLTeam = string;
