import type { Player, PlayerRecommendation } from './player.js';
import type { LeagueSettings } from './league.js';
import { Position, RosterPosition } from './enums.js';

export interface RosterSlot {
  position: RosterPosition;
  player: Player | null;
  isLocked: boolean;
}

export interface BudgetInfo {
  total: number;
  spent: number;
  remaining: number;
  projectedSpend: number;
}

export interface DraftPick {
  player: Player;
  cost: number;
  timestamp: Date;
  round?: number;
  pickNumber?: number;
}

export interface MyTeam {
  name: string;
  budget: BudgetInfo;
  roster: RosterSlot[];
  draftHistory: DraftPick[];
}

export interface PositionScarcity {
  position: Position;
  totalAvailable: number;
  qualityAvailable: number;
  scarcityScore: number;
  nextTierDropoff: number;
}

export interface DraftState {
  league: LeagueSettings;
  myTeam: MyTeam;
  currentPick: number;
  isActive: boolean;
  availablePlayers: Player[];
  draftedPlayers: Player[];
  positionScarcity: PositionScarcity[];
  topRecommendations: PlayerRecommendation[];
  watchList: Player[];
  startTime: Date;
  lastUpdate: Date;
}
