import { DataSource } from './enums.js';
import type { LeagueSettings } from './league.js';

export interface CacheConfig {
  playerDataTTL: number;
  projectionsTTL: number;
  adpTTL: number;
  maxCacheSize: number;
}

export interface UpdateIntervals {
  playerData: number;
  projections: number;
  adp: number;
  injuryReports: number;
}

export interface AppConfig {
  apiKeys: Record<DataSource, string>;
  cacheSettings: CacheConfig;
  defaultLeagueSettings: Partial<LeagueSettings>;
  updateIntervals: UpdateIntervals;
}

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  error?: string;
  timestamp: Date;
  source: DataSource;
}
