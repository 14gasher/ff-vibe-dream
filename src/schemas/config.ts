import { z } from 'zod';
import { DataSource } from '../types/enums.js';
import { LeagueSettingsSchema } from './league.js';

export const CacheConfigSchema = z.object({
  playerDataTTL: z.number().positive(),
  projectionsTTL: z.number().positive(),
  adpTTL: z.number().positive(),
  maxCacheSize: z.number().positive(),
});

export const UpdateIntervalsSchema = z.object({
  playerData: z.number().positive(),
  projections: z.number().positive(),
  adp: z.number().positive(),
  injuryReports: z.number().positive(),
});

export const AppConfigSchema = z.object({
  apiKeys: z.record(z.nativeEnum(DataSource), z.string()),
  cacheSettings: CacheConfigSchema,
  defaultLeagueSettings: LeagueSettingsSchema.partial(),
  updateIntervals: UpdateIntervalsSchema,
});

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    data: dataSchema,
    success: z.boolean(),
    error: z.string().optional(),
    timestamp: z.date(),
    source: z.nativeEnum(DataSource),
  });

export type ValidatedAppConfig = z.infer<typeof AppConfigSchema>;
