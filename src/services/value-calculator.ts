import type { Player, ValueAnalysis } from '../types/player.js';
import type { DraftState, PositionScarcity } from '../types/draft.js';
import type { LeagueSettings } from '../types/league.js';
import { Position } from '../types/enums.js';

export interface VORPCalculation {
  playerValue: number;
  replacementValue: number;
  vorp: number;
  positionRank: number;
}

export interface PriceEfficiencyAnalysis {
  projectedValue: number;
  currentPrice: number;
  efficiency: number;
  bargainScore: number;
}

export interface TierAnalysis {
  tier: number;
  tierRank: number;
  nextTierDropoff: number;
  isLastInTier: boolean;
}

export class ValueCalculator {
  calculateVORP(
    player: Player,
    draftState: DraftState,
    leagueSettings: LeagueSettings
  ): VORPCalculation {
    const replacementValue = this.getReplacementPlayerValue(
      player.position,
      draftState,
      leagueSettings
    );

    const playerValue = player.projections.fantasyPoints;
    const vorp = playerValue - replacementValue;
    const positionRank = this.getPositionRank(player, draftState);

    return {
      playerValue,
      replacementValue,
      vorp,
      positionRank,
    };
  }

  calculatePriceEfficiency(
    player: Player,
    draftState: DraftState
  ): PriceEfficiencyAnalysis {
    const projectedValue = this.calculateProjectedAuctionValue(
      player,
      draftState
    );
    const currentPrice = player.consensusValue;
    const efficiency =
      currentPrice > 0 ? (projectedValue - currentPrice) / projectedValue : 0;
    const bargainScore = Math.max(0, Math.min(10, efficiency * 10));

    return {
      projectedValue,
      currentPrice,
      efficiency,
      bargainScore,
    };
  }

  calculatePositionScarcity(
    position: Position,
    draftState: DraftState,
    leagueSettings: LeagueSettings
  ): PositionScarcity {
    const availablePlayers = draftState.availablePlayers
      .filter(p => p.position === position)
      .sort(
        (a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints
      );

    const totalAvailable = availablePlayers.length;
    const demandIndex = this.calculatePositionDemand(position, leagueSettings);
    const qualityAvailable = Math.max(0, totalAvailable - demandIndex);

    // Scarcity score: higher when demand exceeds quality supply
    const scarcityScore = Math.min(
      10,
      Math.max(0, 10 - (qualityAvailable / Math.max(1, demandIndex)) * 10)
    );

    const nextTierDropoff = this.calculateNextTierDropoff(availablePlayers);

    return {
      position,
      totalAvailable,
      qualityAvailable,
      scarcityScore,
      nextTierDropoff,
    };
  }

  calculateTierAnalysis(player: Player, draftState: DraftState): TierAnalysis {
    const samePositionPlayers = draftState.availablePlayers
      .filter(p => p.position === player.position)
      .sort(
        (a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints
      );

    const playerIndex = samePositionPlayers.findIndex(p => p.id === player.id);
    if (playerIndex === -1) {
      return { tier: 0, tierRank: 0, nextTierDropoff: 0, isLastInTier: false };
    }

    const tier = this.determineTier(player, samePositionPlayers);
    const tierRank = this.getTierRank(player, samePositionPlayers, tier);
    const nextTierDropoff = this.calculateTierDropoff(
      player,
      samePositionPlayers,
      playerIndex
    );
    const isLastInTier = this.isLastPlayerInTier(
      player,
      samePositionPlayers,
      playerIndex
    );

    return {
      tier,
      tierRank,
      nextTierDropoff,
      isLastInTier,
    };
  }

  calculateValueAnalysis(
    player: Player,
    draftState: DraftState,
    leagueSettings: LeagueSettings
  ): ValueAnalysis {
    const vorp = this.calculateVORP(player, draftState, leagueSettings);
    const efficiency = this.calculatePriceEfficiency(player, draftState);
    const tierAnalysis = this.calculateTierAnalysis(player, draftState);

    return {
      currentValue: player.consensusValue,
      projectedValue: efficiency.projectedValue,
      valueOverReplacement: vorp.vorp,
      positionRank: vorp.positionRank,
      tierRank: tierAnalysis.tierRank,
      bargainScore: efficiency.bargainScore,
    };
  }

  private getReplacementPlayerValue(
    position: Position,
    draftState: DraftState,
    leagueSettings: LeagueSettings
  ): number {
    const availablePlayers = draftState.availablePlayers
      .filter(p => p.position === position)
      .sort(
        (a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints
      );

    const demandIndex = this.calculatePositionDemand(position, leagueSettings);
    const replacementPlayer = availablePlayers[demandIndex];

    return replacementPlayer?.projections.fantasyPoints ?? 0;
  }

  private calculatePositionDemand(
    position: Position,
    leagueSettings: LeagueSettings
  ): number {
    const rosterReq = leagueSettings.rosterSettings.positions.find(
      p => p.position.toString() === position.toString()
    );

    if (!rosterReq) return 0;

    // Calculate total demand across all teams
    const totalDemand = rosterReq.min * leagueSettings.teamCount;

    // Add flex demand for RB/WR/TE
    if ([Position.RB, Position.WR, Position.TE].includes(position)) {
      const flexReq = leagueSettings.rosterSettings.positions.find(
        p => p.position.toString() === 'FLEX'
      );
      if (flexReq) {
        // Estimate flex demand split (RB: 40%, WR: 50%, TE: 10%)
        const flexSplit =
          position === Position.RB ? 0.4 : position === Position.WR ? 0.5 : 0.1;
        return totalDemand + flexReq.min * leagueSettings.teamCount * flexSplit;
      }
    }

    return totalDemand;
  }

  private getPositionRank(player: Player, draftState: DraftState): number {
    const samePositionPlayers = draftState.availablePlayers
      .filter(p => p.position === player.position)
      .sort(
        (a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints
      );

    return samePositionPlayers.findIndex(p => p.id === player.id) + 1;
  }

  private calculateProjectedAuctionValue(
    player: Player,
    draftState: DraftState
  ): number {
    // Use VORP-based valuation
    const totalBudget = draftState.league.budget || 200;
    const totalPlayers =
      draftState.league.teamCount *
      draftState.league.rosterSettings.totalRosterSize;

    // Reserve $1 per player for minimum bids
    const availableBudget = totalBudget - totalPlayers;

    // Calculate total VORP for all players
    const allPlayers = [
      ...draftState.availablePlayers,
      ...draftState.draftedPlayers,
    ];
    const totalVORP = allPlayers.reduce((sum, p) => {
      const replacementValue = this.getReplacementPlayerValue(
        p.position,
        draftState,
        draftState.league
      );
      return sum + Math.max(0, p.projections.fantasyPoints - replacementValue);
    }, 0);

    if (totalVORP === 0) return 1;

    // Player's share of total VORP determines their value
    const replacementValue = this.getReplacementPlayerValue(
      player.position,
      draftState,
      draftState.league
    );
    const playerVORP = Math.max(
      0,
      player.projections.fantasyPoints - replacementValue
    );
    const valueShare = playerVORP / totalVORP;

    return Math.max(1, Math.round(1 + availableBudget * valueShare));
  }

  private calculateNextTierDropoff(players: Player[]): number {
    if (players.length < 2) return 0;

    let maxDropoff = 0;
    for (let i = 0; i < players.length - 1; i++) {
      const currentPlayer = players[i];
      const nextPlayer = players[i + 1];
      if (currentPlayer && nextPlayer) {
        const dropoff =
          currentPlayer.projections.fantasyPoints -
          nextPlayer.projections.fantasyPoints;
        maxDropoff = Math.max(maxDropoff, dropoff);
      }
    }

    return maxDropoff;
  }

  private determineTier(player: Player, sortedPlayers: Player[]): number {
    const playerIndex = sortedPlayers.findIndex(p => p.id === player.id);
    if (playerIndex === -1) return 0;

    // Simple tier system based on point dropoffs
    let tier = 1;
    for (let i = 0; i < playerIndex; i++) {
      const currentPlayer = sortedPlayers[i];
      const nextPlayer = sortedPlayers[i + 1];
      if (currentPlayer && nextPlayer) {
        const dropoff =
          currentPlayer.projections.fantasyPoints -
          nextPlayer.projections.fantasyPoints;

        // Significant dropoff indicates new tier
        if (dropoff >= 15) tier++;
        else if (dropoff >= 10 && i < 5) tier++; // Stricter for top players
      }
    }

    return tier;
  }

  private getTierRank(
    player: Player,
    sortedPlayers: Player[],
    tier: number
  ): number {
    const playerIndex = sortedPlayers.findIndex(p => p.id === player.id);
    if (playerIndex === -1) return 0;

    // Count players in same tier before this player
    let tierRank = 1;
    for (let i = 0; i < playerIndex; i++) {
      const currentPlayer = sortedPlayers[i];
      if (currentPlayer) {
        const currentPlayerTier = this.determineTier(
          currentPlayer,
          sortedPlayers
        );
        if (currentPlayerTier === tier) tierRank++;
      }
    }

    return tierRank;
  }

  private calculateTierDropoff(
    player: Player,
    sortedPlayers: Player[],
    playerIndex: number
  ): number {
    if (playerIndex >= sortedPlayers.length - 1) return 0;

    const nextPlayer = sortedPlayers[playerIndex + 1];
    if (!nextPlayer) return 0;

    return (
      player.projections.fantasyPoints - nextPlayer.projections.fantasyPoints
    );
  }

  private isLastPlayerInTier(
    player: Player,
    sortedPlayers: Player[],
    playerIndex: number
  ): boolean {
    if (playerIndex >= sortedPlayers.length - 1) return true;

    const dropoff = this.calculateTierDropoff(
      player,
      sortedPlayers,
      playerIndex
    );
    return dropoff >= 10; // Significant dropoff indicates end of tier
  }
}
