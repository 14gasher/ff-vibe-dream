import { z } from 'zod';
import { Position, RosterPosition } from '../types/enums.js';
import { PlayerSchema, PlayerRecommendationSchema } from './player.js';
import { LeagueSettingsSchema } from './league.js';

export const RosterSlotSchema = z.object({
  position: z.nativeEnum(RosterPosition),
  player: PlayerSchema.nullable(),
  isLocked: z.boolean(),
});

export const BudgetInfoSchema = z.object({
  total: z.number().positive(),
  spent: z.number().min(0),
  remaining: z.number().min(0),
  projectedSpend: z.number().min(0),
});

export const DraftPickSchema = z.object({
  player: PlayerSchema,
  cost: z.number().positive(),
  timestamp: z.date(),
  round: z.number().positive().optional(),
  pickNumber: z.number().positive().optional(),
});

export const MyTeamSchema = z.object({
  name: z.string(),
  budget: BudgetInfoSchema,
  roster: z.array(RosterSlotSchema),
  draftHistory: z.array(DraftPickSchema),
});

export const PositionScarcitySchema = z.object({
  position: z.nativeEnum(Position),
  totalAvailable: z.number().min(0),
  qualityAvailable: z.number().min(0),
  scarcityScore: z.number().min(0).max(10),
  nextTierDropoff: z.number().min(0),
});

export const DraftStateSchema = z.object({
  league: LeagueSettingsSchema,
  myTeam: MyTeamSchema,
  currentPick: z.number().positive(),
  isActive: z.boolean(),
  availablePlayers: z.array(PlayerSchema),
  draftedPlayers: z.array(PlayerSchema),
  positionScarcity: z.array(PositionScarcitySchema),
  topRecommendations: z.array(PlayerRecommendationSchema),
  watchList: z.array(PlayerSchema),
  startTime: z.date(),
  lastUpdate: z.date(),
});

export type ValidatedDraftState = z.infer<typeof DraftStateSchema>;
export type ValidatedMyTeam = z.infer<typeof MyTeamSchema>;
export type ValidatedDraftPick = z.infer<typeof DraftPickSchema>;
