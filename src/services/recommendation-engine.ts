import type {
  Player,
  PlayerRecommendation,
  RiskAssessment,
  RiskFactor,
  RecommendationReason,
} from '../types/player.js';
import type { DraftState, MyTeam } from '../types/draft.js';
import type { LeagueSettings } from '../types/league.js';
import {
  Position,
  RiskLevel,
  ReasonType,
  InjuryStatus,
} from '../types/enums.js';
import { ValueCalculator } from './value-calculator.js';

export interface RecommendationScore {
  total: number;
  components: {
    value: number;
    need: number;
    scarcity: number;
    risk: number;
  };
}

export interface RecommendationConfig {
  weights: {
    value: number;
    need: number;
    scarcity: number;
    risk: number;
  };
  maxRecommendations: number;
}

export class RecommendationEngine {
  private valueCalculator: ValueCalculator;
  private config: RecommendationConfig;

  constructor(config?: Partial<RecommendationConfig>) {
    this.valueCalculator = new ValueCalculator();
    this.config = {
      weights: {
        value: 0.35,
        need: 0.3,
        scarcity: 0.25,
        risk: 0.1,
      },
      maxRecommendations: 10,
      ...config,
    };
  }

  generateRecommendations(
    draftState: DraftState,
    maxResults?: number
  ): PlayerRecommendation[] {
    const limit = maxResults || this.config.maxRecommendations;
    const availablePlayers = draftState.availablePlayers;

    // Calculate scores for all available players
    const scoredPlayers = availablePlayers.map(player => {
      const score = this.calculateRecommendationScore(player, draftState);
      const valueAnalysis = this.valueCalculator.calculateValueAnalysis(
        player,
        draftState,
        draftState.league
      );
      const riskAssessment = this.calculateRiskAssessment(player);
      const reasoning = this.generateReasoning(player, draftState, score);
      const alternatives = this.findAlternatives(player, availablePlayers);

      return {
        player,
        score: score.total,
        reasoning,
        value: valueAnalysis,
        risk: riskAssessment,
        alternatives,
      };
    });

    // Sort by score and return top recommendations
    return scoredPlayers.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  calculateRecommendationScore(
    player: Player,
    draftState: DraftState
  ): RecommendationScore {
    const valueScore = this.calculateValueScore(player, draftState);
    const needScore = this.calculateNeedScore(player, draftState);
    const scarcityScore = this.calculateScarcityScore(player, draftState);
    const riskPenalty = this.calculateRiskPenalty(player);

    const components = {
      value: valueScore * this.config.weights.value,
      need: needScore * this.config.weights.need,
      scarcity: scarcityScore * this.config.weights.scarcity,
      risk: riskPenalty * this.config.weights.risk,
    };

    const total = Math.max(
      0,
      components.value + components.need + components.scarcity - components.risk
    );

    return { total, components };
  }

  private calculateValueScore(player: Player, draftState: DraftState): number {
    const vorp = this.valueCalculator.calculateVORP(
      player,
      draftState,
      draftState.league
    );
    const efficiency = this.valueCalculator.calculatePriceEfficiency(
      player,
      draftState
    );

    // VORP component (0-50 points, normalized to 0-50)
    const vorpScore = Math.min(50, Math.max(0, vorp.vorp * 2));

    // Price efficiency component (0-50 points)
    const efficiencyScore = Math.min(
      50,
      Math.max(0, efficiency.efficiency * 50)
    );

    return (vorpScore + efficiencyScore) / 2; // Average to get 0-50 scale
  }

  private calculateNeedScore(player: Player, draftState: DraftState): number {
    const team = draftState.myTeam;
    const leagueSettings = draftState.league;

    const positionNeed = this.calculatePositionNeed(
      player.position,
      team,
      leagueSettings
    );
    const depthNeed = this.calculateDepthNeed(player.position, team);
    const flexibilityBonus = this.calculateFlexibilityBonus(
      player,
      team,
      leagueSettings
    );

    return Math.min(100, positionNeed + depthNeed + flexibilityBonus);
  }

  private calculateScarcityScore(
    player: Player,
    draftState: DraftState
  ): number {
    const positionScarcity = this.valueCalculator.calculatePositionScarcity(
      player.position,
      draftState,
      draftState.league
    );

    const tierAnalysis = this.valueCalculator.calculateTierAnalysis(
      player,
      draftState
    );

    // Base scarcity (0-50)
    const baseScarcity = (positionScarcity.scarcityScore / 10) * 50;

    // Tier dropoff bonus (0-50)
    const tierBonus = tierAnalysis.isLastInTier
      ? 30
      : tierAnalysis.nextTierDropoff >= 15
        ? 20
        : tierAnalysis.nextTierDropoff >= 10
          ? 10
          : 0;

    return Math.min(100, baseScarcity + tierBonus);
  }

  private calculateRiskPenalty(player: Player): number {
    const injuryRisk = this.calculateInjuryRisk(player);
    const consistencyRisk = this.calculateConsistencyRisk(player);
    const situationRisk = this.calculateSituationRisk(player);

    return Math.min(100, injuryRisk + consistencyRisk + situationRisk);
  }

  private calculatePositionNeed(
    position: Position,
    team: MyTeam,
    settings: LeagueSettings
  ): number {
    const requirement = settings.rosterSettings.positions.find(
      p => p.position.toString() === position.toString()
    );

    if (!requirement) return 0;

    const currentCount = team.roster.filter(
      slot => slot.position.toString() === position.toString() && slot.player
    ).length;

    const needed = requirement.min - currentCount;

    if (needed > 0) {
      return Math.min(60, needed * 30); // 30 points per missing starter
    }

    // Bonus for depth if under max
    const depthNeeded = requirement.max - currentCount;
    return depthNeeded > 0 ? Math.min(20, depthNeeded * 10) : 0;
  }

  private calculateDepthNeed(position: Position, team: MyTeam): number {
    const currentPlayers = team.roster
      .filter(slot => slot.player?.position === position)
      .map(slot => slot.player!)
      .sort(
        (a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints
      );

    if (currentPlayers.length === 0) return 0;

    // Check quality of current players at position
    const averagePoints =
      currentPlayers.reduce((sum, p) => sum + p.projections.fantasyPoints, 0) /
      currentPlayers.length;

    // If current average is low, increase need for better players
    const positionAverage = this.getPositionAverage(position);
    const qualityGap = Math.max(0, positionAverage - averagePoints);

    return Math.min(20, qualityGap / 10);
  }

  private calculateFlexibilityBonus(
    player: Player,
    team: MyTeam,
    settings: LeagueSettings
  ): number {
    // Bonus for players eligible for FLEX positions
    if ([Position.RB, Position.WR, Position.TE].includes(player.position)) {
      const flexReq = settings.rosterSettings.positions.find(
        p => p.position.toString() === 'FLEX'
      );

      if (flexReq) {
        const flexEligibleCount = team.roster.filter(
          slot =>
            slot.player &&
            [Position.RB, Position.WR, Position.TE].includes(
              slot.player.position
            )
        ).length;

        const totalFlexNeed = flexReq.min;
        const flexNeed = Math.max(0, totalFlexNeed - flexEligibleCount);

        return Math.min(20, flexNeed * 10);
      }
    }

    return 0;
  }

  private calculateInjuryRisk(player: Player): number {
    let risk = 0;

    switch (player.injuryStatus) {
      case InjuryStatus.OUT:
      case InjuryStatus.IR:
        risk += 40;
        break;
      case InjuryStatus.DOUBTFUL:
        risk += 25;
        break;
      case InjuryStatus.QUESTIONABLE:
        risk += 10;
        break;
    }

    // Age-based injury risk
    if (player.yearsExperience > 8) risk += 10;
    else if (player.yearsExperience > 6) risk += 5;

    return Math.min(50, risk);
  }

  private calculateConsistencyRisk(player: Player): number {
    // Based on historical consistency score
    const consistencyScore = player.historicalData.valueConsistency;
    const risk = Math.max(0, (10 - consistencyScore) * 3);

    return Math.min(30, risk);
  }

  private calculateSituationRisk(player: Player): number {
    let risk = 0;

    // Rookie risk
    if (player.isRookie) risk += 15;

    // New team/situation risk (would need additional data)
    // For now, use trend direction as proxy
    if (player.historicalData.trendDirection === 'falling') risk += 10;

    return Math.min(20, risk);
  }

  private calculateRiskAssessment(player: Player): RiskAssessment {
    const factors: RiskFactor[] = [];
    let injuryRisk = 0;
    let consistencyScore = player.historicalData.valueConsistency;

    // Injury factors
    if (player.injuryStatus !== InjuryStatus.HEALTHY) {
      factors.push({
        type: 'injury',
        level:
          player.injuryStatus === InjuryStatus.OUT
            ? RiskLevel.HIGH
            : RiskLevel.MEDIUM,
        description: `Currently ${player.injuryStatus.toLowerCase()}`,
      });
      injuryRisk = player.injuryStatus === InjuryStatus.OUT ? 8 : 5;
    }

    // Age factors
    if (player.yearsExperience > 8) {
      factors.push({
        type: 'age',
        level: RiskLevel.MEDIUM,
        description: 'Veteran player with higher injury risk',
      });
    }

    // Performance factors
    if (player.historicalData.trendDirection === 'falling') {
      factors.push({
        type: 'performance',
        level: RiskLevel.MEDIUM,
        description: 'Declining performance trend',
      });
    }

    // Rookie factors
    if (player.isRookie) {
      factors.push({
        type: 'situation',
        level: RiskLevel.MEDIUM,
        description: 'Rookie with unproven NFL performance',
      });
    }

    const overall =
      factors.length === 0
        ? RiskLevel.LOW
        : factors.some(f => f.level === RiskLevel.HIGH)
          ? RiskLevel.HIGH
          : factors.length > 2
            ? RiskLevel.HIGH
            : RiskLevel.MEDIUM;

    return {
      overall,
      factors,
      injuryRisk,
      consistencyScore,
    };
  }

  private generateReasoning(
    player: Player,
    draftState: DraftState,
    score: RecommendationScore
  ): RecommendationReason[] {
    const reasons: RecommendationReason[] = [];

    // Value reasoning
    if (score.components.value > 15) {
      const efficiency = this.valueCalculator.calculatePriceEfficiency(
        player,
        draftState
      );
      reasons.push({
        type: ReasonType.VALUE,
        description: `Excellent value at $${player.consensusValue} (${(efficiency.efficiency * 100).toFixed(0)}% efficiency)`,
        impact: score.components.value / 10,
      });
    }

    // Need reasoning
    if (score.components.need > 15) {
      reasons.push({
        type: ReasonType.NEED,
        description: `Fills critical roster need at ${player.position}`,
        impact: score.components.need / 10,
      });
    }

    // Scarcity reasoning
    if (score.components.scarcity > 15) {
      const tierAnalysis = this.valueCalculator.calculateTierAnalysis(
        player,
        draftState
      );
      if (tierAnalysis.isLastInTier) {
        reasons.push({
          type: ReasonType.SCARCITY,
          description: `Last player in tier with ${tierAnalysis.nextTierDropoff.toFixed(1)} point dropoff`,
          impact: score.components.scarcity / 10,
        });
      } else {
        reasons.push({
          type: ReasonType.SCARCITY,
          description: `Position scarcity - limited quality options remaining`,
          impact: score.components.scarcity / 10,
        });
      }
    }

    // Risk reasoning
    if (score.components.risk > 10) {
      reasons.push({
        type: ReasonType.SAFETY,
        description: `Higher risk due to ${player.injuryStatus !== InjuryStatus.HEALTHY ? 'injury status' : 'consistency concerns'}`,
        impact: -score.components.risk / 10,
      });
    }

    return reasons;
  }

  private findAlternatives(
    player: Player,
    availablePlayers: Player[]
  ): Player[] {
    return availablePlayers
      .filter(
        p =>
          p.id !== player.id &&
          p.position === player.position &&
          Math.abs(
            p.projections.fantasyPoints - player.projections.fantasyPoints
          ) <= 20
      )
      .sort((a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints)
      .slice(0, 3);
  }

  private getPositionAverage(position: Position): number {
    // Rough estimates for position scoring averages
    switch (position) {
      case Position.QB:
        return 280;
      case Position.RB:
        return 180;
      case Position.WR:
        return 160;
      case Position.TE:
        return 120;
      case Position.K:
        return 120;
      case Position.DST:
        return 100;
      default:
        return 150;
    }
  }
}
