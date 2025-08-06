import { z } from 'zod';
import type { Player, DraftState, LeagueSettings } from '../types/index.js';
import {
  Position,
  InjuryStatus,
  DataSource,
  DraftFormat,
} from '../types/enums.js';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface DataQualityReport {
  totalPlayers: number;
  validPlayers: number;
  invalidPlayers: number;
  missingProjections: number;
  missingADP: number;
  duplicateIds: string[];
  positionBreakdown: Record<Position, number>;
  dataSourceBreakdown: Record<DataSource, number>;
  validationErrors: string[];
  qualityScore: number; // 0-100
}

export class DataValidatorService {
  private readonly playerSchema = z.object({
    id: z.string().min(1, 'Player ID is required'),
    name: z.string().min(1, 'Player name is required'),
    position: z.enum([
      Position.QB,
      Position.RB,
      Position.WR,
      Position.TE,
      Position.K,
      Position.DST,
    ]),
    team: z.string().min(1, 'Team is required'),
    byeWeek: z.number().int().min(1).max(18),
    adp: z.number().min(0).max(1000),
    consensusValue: z.number().min(0),
    injuryStatus: z.enum([
      InjuryStatus.HEALTHY,
      InjuryStatus.QUESTIONABLE,
      InjuryStatus.DOUBTFUL,
      InjuryStatus.OUT,
      InjuryStatus.IR,
      InjuryStatus.PUP,
    ]),
    isRookie: z.boolean(),
    yearsExperience: z.number().int().min(0).max(25),
    lastUpdated: z.date(),
    dataSource: z.enum([
      DataSource.SLEEPER,
      DataSource.ESPN,
      DataSource.MANUAL,
    ]),
    projections: z.object({
      fantasyPoints: z.number().min(0),
      gamesPlayed: z.number().min(0).max(17),
    }),
  });

  private readonly leagueSettingsSchema = z.object({
    name: z.string().min(1, 'League name is required'),
    format: z.enum([DraftFormat.AUCTION, DraftFormat.SNAKE]),
    teamCount: z.number().int().min(8).max(16),
    budget: z.number().int().min(100).optional(),
    scoringSystem: z.object({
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
    }),
  });

  public validatePlayer(player: Player): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    try {
      this.playerSchema.parse(player);
    } catch (error) {
      result.isValid = false;
      if (error instanceof z.ZodError) {
        result.errors = error.issues.map(
          (e: any) => `${e.path.join('.')}: ${e.message}`
        );
      } else {
        result.errors.push(`Validation error: ${error}`);
      }
    }

    // Additional business logic validations
    this.validatePlayerBusinessRules(player, result);

    return result;
  }

  public validatePlayers(players: Player[]): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    const playerIds = new Set<string>();
    const duplicateIds: string[] = [];

    for (const player of players) {
      // Check for duplicate IDs
      if (playerIds.has(player.id)) {
        duplicateIds.push(player.id);
      } else {
        playerIds.add(player.id);
      }

      // Validate individual player
      const playerValidation = this.validatePlayer(player);
      if (!playerValidation.isValid) {
        result.isValid = false;
        result.errors.push(
          `Player ${player.name} (${player.id}): ${playerValidation.errors.join(', ')}`
        );
      }
      result.warnings.push(...playerValidation.warnings);
    }

    if (duplicateIds.length > 0) {
      result.isValid = false;
      result.errors.push(
        `Duplicate player IDs found: ${duplicateIds.join(', ')}`
      );
    }

    return result;
  }

  public validateLeagueSettings(settings: LeagueSettings): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    try {
      this.leagueSettingsSchema.parse(settings);
    } catch (error) {
      result.isValid = false;
      if (error instanceof z.ZodError) {
        result.errors = error.issues.map(
          (e: any) => `${e.path.join('.')}: ${e.message}`
        );
      } else {
        result.errors.push(`Validation error: ${error}`);
      }
    }

    // Additional validations
    if (settings.format === DraftFormat.AUCTION && !settings.budget) {
      result.errors.push('Budget is required for auction drafts');
      result.isValid = false;
    }

    if (settings.rosterSettings.totalRosterSize < 15) {
      result.warnings.push('Roster size is smaller than typical (15+ players)');
    }

    return result;
  }

  public validateDraftState(draftState: DraftState): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Validate league settings
    const leagueValidation = this.validateLeagueSettings(draftState.league);
    if (!leagueValidation.isValid) {
      result.isValid = false;
      result.errors.push(...leagueValidation.errors);
    }
    result.warnings.push(...leagueValidation.warnings);

    // Validate available players
    if (draftState.availablePlayers.length === 0) {
      result.errors.push('No available players found');
      result.isValid = false;
    }

    // Validate budget consistency
    if (draftState.league.format === DraftFormat.AUCTION) {
      const totalSpent = draftState.myTeam.budget.spent;
      const remaining = draftState.myTeam.budget.remaining;
      const total = draftState.myTeam.budget.total;

      if (Math.abs(totalSpent + remaining - total) > 0.01) {
        result.errors.push('Budget calculations are inconsistent');
        result.isValid = false;
      }
    }

    return result;
  }

  public generateDataQualityReport(players: Player[]): DataQualityReport {
    const report: DataQualityReport = {
      totalPlayers: players.length,
      validPlayers: 0,
      invalidPlayers: 0,
      missingProjections: 0,
      missingADP: 0,
      duplicateIds: [],
      positionBreakdown: {} as Record<Position, number>,
      dataSourceBreakdown: {} as Record<DataSource, number>,
      validationErrors: [],
      qualityScore: 0,
    };

    // Initialize counters
    Object.values(Position).forEach(pos => {
      report.positionBreakdown[pos] = 0;
    });
    Object.values(DataSource).forEach(source => {
      report.dataSourceBreakdown[source] = 0;
    });

    const seenIds = new Set<string>();

    for (const player of players) {
      // Check for duplicates
      if (seenIds.has(player.id)) {
        report.duplicateIds.push(player.id);
      } else {
        seenIds.add(player.id);
      }

      // Validate player
      const validation = this.validatePlayer(player);
      if (validation.isValid) {
        report.validPlayers++;
      } else {
        report.invalidPlayers++;
        report.validationErrors.push(...validation.errors);
      }

      // Check for missing data
      if (!player.projections || player.projections.fantasyPoints === 0) {
        report.missingProjections++;
      }

      if (!player.adp || player.adp === 0) {
        report.missingADP++;
      }

      // Update breakdowns
      report.positionBreakdown[player.position]++;
      report.dataSourceBreakdown[player.dataSource]++;
    }

    // Calculate quality score
    report.qualityScore = this.calculateQualityScore(report);

    return report;
  }

  private validatePlayerBusinessRules(
    player: Player,
    result: ValidationResult
  ): void {
    // Check for reasonable fantasy point projections by position
    const minProjections: Record<Position, number> = {
      [Position.QB]: 150,
      [Position.RB]: 50,
      [Position.WR]: 50,
      [Position.TE]: 30,
      [Position.K]: 60,
      [Position.DST]: 60,
    };

    if (
      player.projections.fantasyPoints > 0 &&
      player.projections.fantasyPoints < minProjections[player.position]
    ) {
      result.warnings.push(
        `Low fantasy point projection for ${player.position}: ${player.projections.fantasyPoints}`
      );
    }

    // Check for reasonable ADP
    if (
      player.adp > 0 &&
      player.adp < 10 &&
      player.projections.fantasyPoints < 200
    ) {
      result.warnings.push(
        `High ADP (${player.adp}) but low projections (${player.projections.fantasyPoints})`
      );
    }

    // Check for injury status consistency
    if (
      player.injuryStatus === InjuryStatus.OUT &&
      player.projections.gamesPlayed > 10
    ) {
      result.warnings.push(
        `Player marked as OUT but projected for ${player.projections.gamesPlayed} games`
      );
    }

    // Check for rookie consistency
    if (player.isRookie && player.yearsExperience > 0) {
      result.warnings.push(
        `Player marked as rookie but has ${player.yearsExperience} years experience`
      );
    }

    // Check data freshness
    const daysSinceUpdate =
      (Date.now() - player.lastUpdated.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceUpdate > 7) {
      result.warnings.push(
        `Player data is ${Math.round(daysSinceUpdate)} days old`
      );
    }
  }

  private calculateQualityScore(report: DataQualityReport): number {
    if (report.totalPlayers === 0) return 0;

    let score = 100;

    // Deduct for invalid players
    const invalidPlayerPenalty =
      (report.invalidPlayers / report.totalPlayers) * 30;
    score -= invalidPlayerPenalty;

    // Deduct for missing projections
    const missingProjectionsPenalty =
      (report.missingProjections / report.totalPlayers) * 20;
    score -= missingProjectionsPenalty;

    // Deduct for missing ADP
    const missingADPPenalty = (report.missingADP / report.totalPlayers) * 15;
    score -= missingADPPenalty;

    // Deduct for duplicates
    const duplicatePenalty =
      (report.duplicateIds.length / report.totalPlayers) * 25;
    score -= duplicatePenalty;

    // Bonus for good position distribution
    const expectedPositions = {
      [Position.QB]: 0.08, // ~8% QBs
      [Position.RB]: 0.25, // ~25% RBs
      [Position.WR]: 0.35, // ~35% WRs
      [Position.TE]: 0.12, // ~12% TEs
      [Position.K]: 0.1, // ~10% Kickers
      [Position.DST]: 0.1, // ~10% DSTs
    };

    let distributionScore = 0;
    for (const [position, expectedRatio] of Object.entries(expectedPositions)) {
      const actualRatio =
        report.positionBreakdown[position as Position] / report.totalPlayers;
      const difference = Math.abs(actualRatio - expectedRatio);
      distributionScore += Math.max(0, 1 - difference * 5); // Penalty for deviation
    }
    score += (distributionScore / Object.keys(expectedPositions).length) * 10;

    return Math.max(0, Math.min(100, Math.round(score)));
  }
}
