import { z } from 'zod';
import { DraftFormat, RosterPosition } from '../types/enums.js';

export const ScoringSystemSchema = z.object({
  passing: z.object({
    yards: z.number(),
    touchdowns: z.number(),
    interceptions: z.number(),
  }),
  rushing: z.object({
    yards: z.number(),
    touchdowns: z.number(),
  }),
  receiving: z.object({
    receptions: z.number(),
    yards: z.number(),
    touchdowns: z.number(),
  }),
  misc: z.object({
    fumbles: z.number(),
    twoPointConversions: z.number(),
  }),
});

export const RosterRequirementSchema = z.object({
  position: z.nativeEnum(RosterPosition),
  min: z.number().min(0),
  max: z.number().min(0),
});

export const RosterSettingsSchema = z.object({
  positions: z.array(RosterRequirementSchema),
  benchSize: z.number().min(0),
  irSlots: z.number().min(0),
  totalRosterSize: z.number().positive(),
});

export const LeagueSettingsSchema = z.object({
  name: z.string(),
  format: z.nativeEnum(DraftFormat),
  scoringSystem: ScoringSystemSchema,
  rosterSettings: RosterSettingsSchema,
  budget: z.number().positive().optional(),
  teamCount: z.number().min(2).max(32),
});

export type ValidatedLeagueSettings = z.infer<typeof LeagueSettingsSchema>;
