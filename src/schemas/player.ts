import { z } from 'zod';
import {
  Position,
  InjuryStatus,
  DataSource,
  RiskLevel,
  ReasonType,
} from '../types/enums.js';

export const PlayerProjectionsSchema = z.object({
  passingYards: z.number().optional(),
  passingTDs: z.number().optional(),
  interceptions: z.number().optional(),
  rushingYards: z.number().optional(),
  rushingTDs: z.number().optional(),
  receptions: z.number().optional(),
  receivingYards: z.number().optional(),
  receivingTDs: z.number().optional(),
  fumbles: z.number().optional(),
  fantasyPoints: z.number(),
  gamesPlayed: z.number().min(0).max(17),
});

export const WeeklyStatsSchema = PlayerProjectionsSchema.extend({
  week: z.number().min(1).max(18),
  opponent: z.string(),
  gameResult: z.enum(['W', 'L', 'T']).nullable(),
});

export const PlayerStatsSchema = z.object({
  weeklyStats: z.array(WeeklyStatsSchema),
  seasonTotal: PlayerProjectionsSchema,
});

export const SeasonDataSchema = z.object({
  year: z.number().min(2000).max(2030),
  fantasyPoints: z.number(),
  gamesPlayed: z.number().min(0).max(17),
  finalRank: z.number().positive(),
});

export const HistoricalPlayerDataSchema = z.object({
  previousSeasons: z.array(SeasonDataSchema),
  valueConsistency: z.number().min(0).max(10),
  trendDirection: z.enum(['rising', 'falling', 'stable']),
});

export const DraftPlayerDataSchema = z.object({
  status: z.enum(['available', 'drafted']),
  draftPrice: z.number().positive().optional(),
  draftTimestamp: z.date().optional(),
  notes: z.string().optional(),
});

export const PlayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: z.nativeEnum(Position),
  team: z.string(),
  byeWeek: z.number().min(1).max(18),
  projections: PlayerProjectionsSchema,
  stats: PlayerStatsSchema,
  historicalData: HistoricalPlayerDataSchema,
  adp: z.number().positive(),
  consensusValue: z.number().positive(),
  draftData: DraftPlayerDataSchema,
  injuryStatus: z.nativeEnum(InjuryStatus),
  isRookie: z.boolean(),
  yearsExperience: z.number().min(0),
  lastUpdated: z.date(),
  dataSource: z.nativeEnum(DataSource),
});

export const ValueAnalysisSchema = z.object({
  currentValue: z.number(),
  projectedValue: z.number(),
  valueOverReplacement: z.number(),
  positionRank: z.number().positive(),
  tierRank: z.number().positive(),
  bargainScore: z.number(),
});

export const RiskFactorSchema = z.object({
  type: z.enum(['injury', 'age', 'situation', 'performance', 'usage']),
  level: z.nativeEnum(RiskLevel),
  description: z.string(),
});

export const RiskAssessmentSchema = z.object({
  overall: z.nativeEnum(RiskLevel),
  factors: z.array(RiskFactorSchema),
  injuryRisk: z.number().min(0).max(10),
  consistencyScore: z.number().min(0).max(10),
});

export const RecommendationReasonSchema = z.object({
  type: z.nativeEnum(ReasonType),
  description: z.string(),
  impact: z.number().min(-10).max(10),
});

export const PlayerRecommendationSchema = z.object({
  player: PlayerSchema,
  score: z.number().min(0).max(100),
  reasoning: z.array(RecommendationReasonSchema),
  value: ValueAnalysisSchema,
  risk: RiskAssessmentSchema,
  alternatives: z.array(PlayerSchema),
});

export const PlayerFilterSchema = z.object({
  positions: z.array(z.nativeEnum(Position)).optional(),
  teams: z.array(z.string()).optional(),
  maxPrice: z.number().positive().optional(),
  minProjectedPoints: z.number().optional(),
  injuryStatus: z.array(z.nativeEnum(InjuryStatus)).optional(),
  isAvailable: z.boolean().optional(),
});

export const SortOptionsSchema = z.object({
  field: z.union([
    z.literal('id'),
    z.literal('name'),
    z.literal('position'),
    z.literal('team'),
    z.literal('byeWeek'),
    z.literal('adp'),
    z.literal('consensusValue'),
    z.literal('injuryStatus'),
    z.literal('isRookie'),
    z.literal('yearsExperience'),
    z.literal('lastUpdated'),
    z.literal('dataSource'),
    z.literal('projectedPoints'),
    z.literal('value'),
  ]),
  direction: z.enum(['asc', 'desc']),
});

export type ValidatedPlayer = z.infer<typeof PlayerSchema>;
export type ValidatedPlayerRecommendation = z.infer<
  typeof PlayerRecommendationSchema
>;
export type ValidatedPlayerFilter = z.infer<typeof PlayerFilterSchema>;
export type ValidatedSortOptions = z.infer<typeof SortOptionsSchema>;
