import type { DraftState } from './draft.js';
import type {
  Player,
  HistoricalPlayerData,
  PlayerProjections,
} from './player.js';
import { Position, DataSource } from './enums.js';

export interface ExportConfig {
  format: 'json' | 'csv';
  includeProjections: boolean;
  includeHistorical: boolean;
}

export interface DraftSummary {
  totalSpent: number;
  averageCost: number;
  positionBreakdown: Record<Position, number>;
  valueScore: number;
}

export interface DraftExport {
  draftState: DraftState;
  finalRoster: Player[];
  draftSummary: DraftSummary;
  exportTimestamp: Date;
}

export interface InjuryReport {
  playerId: string;
  status: string;
  description: string;
  lastUpdated: Date;
}

export interface PreloadedData {
  players: Player[];
  projections: Record<string, PlayerProjections>;
  historicalData: Record<string, HistoricalPlayerData>;
  adpData: Record<string, number>;
  injuryReports: InjuryReport[];
  loadTimestamp: Date;
  season: number;
  dataVersion: string;
  sources: DataSource[];
}

export interface ManualOverride {
  playerId: string;
  field: keyof Player;
  originalValue: unknown;
  overrideValue: unknown;
  reason: string;
  timestamp: Date;
}

export interface LocalBackup {
  draftState: DraftState;
  manualOverrides: ManualOverride[];
  backupTimestamp: Date;
}
