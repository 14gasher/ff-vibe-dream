import type { Player } from '../types/player.js';
import type {
  DraftState,
  MyTeam,
  RosterSlot,
  BudgetInfo,
  DraftPick,
  PositionScarcity,
} from '../types/draft.js';
import type { LeagueSettings } from '../types/league.js';
import { Position, RosterPosition } from '../types/enums.js';
import { ValueCalculator } from './value-calculator.js';
import { RecommendationEngine } from './recommendation-engine.js';

export interface DraftManagerConfig {
  autoSave: boolean;
  maxWatchListSize: number;
  budgetWarningThreshold: number;
}

export class DraftManager {
  private valueCalculator: ValueCalculator;
  private recommendationEngine: RecommendationEngine;
  private config: DraftManagerConfig;

  constructor(config?: Partial<DraftManagerConfig>) {
    this.valueCalculator = new ValueCalculator();
    this.recommendationEngine = new RecommendationEngine();
    this.config = {
      autoSave: true,
      maxWatchListSize: 20,
      budgetWarningThreshold: 0.1, // 10% of budget remaining
      ...config,
    };
  }

  initializeDraft(
    leagueSettings: LeagueSettings,
    allPlayers: Player[],
    teamName: string = 'My Team'
  ): DraftState {
    const myTeam = this.createEmptyTeam(leagueSettings, teamName);
    const positionScarcity = this.calculateInitialScarcity(
      allPlayers,
      leagueSettings
    );

    return {
      league: leagueSettings,
      myTeam,
      currentPick: 1,
      isActive: true,
      availablePlayers: [...allPlayers],
      draftedPlayers: [],
      positionScarcity,
      topRecommendations: [],
      watchList: [],
      startTime: new Date(),
      lastUpdate: new Date(),
    };
  }

  draftPlayer(
    draftState: DraftState,
    player: Player,
    cost: number,
    isMyPick: boolean = true
  ): DraftState {
    const updatedState = { ...draftState };

    // Remove player from available players
    updatedState.availablePlayers = updatedState.availablePlayers.filter(
      p => p.id !== player.id
    );

    // Add to drafted players
    const draftedPlayer = { ...player };
    draftedPlayer.draftData = {
      status: 'drafted',
      draftPrice: cost,
      draftTimestamp: new Date(),
    };
    updatedState.draftedPlayers.push(draftedPlayer);

    if (isMyPick) {
      // Add to my team
      const draftPick: DraftPick = {
        player: draftedPlayer,
        cost,
        timestamp: new Date(),
        round: Math.ceil(
          updatedState.currentPick / updatedState.league.teamCount
        ),
        pickNumber: updatedState.currentPick,
      };

      updatedState.myTeam = this.addPlayerToTeam(
        updatedState.myTeam,
        draftedPlayer,
        cost,
        draftPick
      );

      // Remove from watch list if present
      updatedState.watchList = updatedState.watchList.filter(
        p => p.id !== player.id
      );
    }

    // Update draft state
    updatedState.currentPick++;
    updatedState.lastUpdate = new Date();

    // Recalculate position scarcity and recommendations
    updatedState.positionScarcity = this.updatePositionScarcity(
      updatedState.availablePlayers,
      updatedState.league
    );
    updatedState.topRecommendations =
      this.recommendationEngine.generateRecommendations(updatedState);

    return updatedState;
  }

  addToWatchList(draftState: DraftState, player: Player): DraftState {
    if (draftState.watchList.length >= this.config.maxWatchListSize) {
      throw new Error(
        `Watch list is full (max ${this.config.maxWatchListSize} players)`
      );
    }

    if (draftState.watchList.some(p => p.id === player.id)) {
      return draftState; // Already in watch list
    }

    return {
      ...draftState,
      watchList: [...draftState.watchList, player],
      lastUpdate: new Date(),
    };
  }

  removeFromWatchList(draftState: DraftState, playerId: string): DraftState {
    return {
      ...draftState,
      watchList: draftState.watchList.filter(p => p.id !== playerId),
      lastUpdate: new Date(),
    };
  }

  updateBudgetProjection(draftState: DraftState): DraftState {
    const updatedTeam = { ...draftState.myTeam };
    const remainingSlots = this.getRemainingRosterSlots(updatedTeam);
    const averageCostPerSlot =
      remainingSlots > 0 ? updatedTeam.budget.remaining / remainingSlots : 0;

    updatedTeam.budget.projectedSpend =
      updatedTeam.budget.spent + remainingSlots * averageCostPerSlot;

    return {
      ...draftState,
      myTeam: updatedTeam,
      lastUpdate: new Date(),
    };
  }

  getBudgetStatus(team: MyTeam): {
    status: 'healthy' | 'warning' | 'critical';
    message: string;
    remainingSlots: number;
    averagePerSlot: number;
  } {
    const remainingSlots = this.getRemainingRosterSlots(team);
    const averagePerSlot =
      remainingSlots > 0 ? team.budget.remaining / remainingSlots : 0;
    const budgetRatio = team.budget.remaining / team.budget.total;

    let status: 'healthy' | 'warning' | 'critical';
    let message: string;

    if (budgetRatio < 0.05) {
      status = 'critical';
      message = 'Budget critically low - consider $1 players only';
    } else if (budgetRatio < this.config.budgetWarningThreshold) {
      status = 'warning';
      message = `Budget running low - $${averagePerSlot.toFixed(0)} average per remaining slot`;
    } else {
      status = 'healthy';
      message = `$${averagePerSlot.toFixed(0)} average per remaining slot`;
    }

    return {
      status,
      message,
      remainingSlots,
      averagePerSlot,
    };
  }

  getRosterNeeds(
    team: MyTeam,
    leagueSettings: LeagueSettings
  ): {
    position: RosterPosition;
    needed: number;
    priority: 'critical' | 'high' | 'medium' | 'low';
  }[] {
    const needs: {
      position: RosterPosition;
      needed: number;
      priority: 'critical' | 'high' | 'medium' | 'low';
    }[] = [];

    for (const requirement of leagueSettings.rosterSettings.positions) {
      const currentCount = team.roster.filter(
        slot => slot.position === requirement.position && slot.player
      ).length;

      const needed = requirement.min - currentCount;
      if (needed > 0) {
        const priority =
          needed >= 2 ? 'critical' : needed === 1 ? 'high' : 'medium';

        needs.push({
          position: requirement.position,
          needed,
          priority,
        });
      } else {
        // Check for depth needs
        const depthNeeded = requirement.max - currentCount;
        if (depthNeeded > 0) {
          needs.push({
            position: requirement.position,
            needed: depthNeeded,
            priority: 'low',
          });
        }
      }
    }

    return needs.sort((a, b) => {
      const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  exportDraftResults(draftState: DraftState): {
    summary: {
      totalSpent: number;
      playersSelected: number;
      averageCost: number;
      positionBreakdown: Record<string, number>;
    };
    roster: Array<{
      player: Player;
      cost: number;
      position: RosterPosition;
      value: number;
    }>;
    draftHistory: DraftPick[];
  } {
    const team = draftState.myTeam;
    const totalSpent = team.budget.spent;
    const playersSelected = team.draftHistory.length;
    const averageCost = playersSelected > 0 ? totalSpent / playersSelected : 0;

    const positionBreakdown: Record<string, number> = {};
    team.roster.forEach(slot => {
      if (slot.player) {
        positionBreakdown[slot.player.position] =
          (positionBreakdown[slot.player.position] || 0) + 1;
      }
    });

    const roster = team.roster
      .filter(slot => slot.player)
      .map(slot => ({
        player: slot.player!,
        cost: slot.player!.draftData.draftPrice || 0,
        position: slot.position,
        value: this.valueCalculator.calculateValueAnalysis(
          slot.player!,
          draftState,
          draftState.league
        ).valueOverReplacement,
      }));

    return {
      summary: {
        totalSpent,
        playersSelected,
        averageCost,
        positionBreakdown,
      },
      roster,
      draftHistory: team.draftHistory,
    };
  }

  private createEmptyTeam(
    leagueSettings: LeagueSettings,
    teamName: string
  ): MyTeam {
    const roster: RosterSlot[] = [];

    // Create roster slots based on league settings
    for (const requirement of leagueSettings.rosterSettings.positions) {
      for (let i = 0; i < requirement.max; i++) {
        roster.push({
          position: requirement.position,
          player: null,
          isLocked: false,
        });
      }
    }

    // Add bench slots
    for (let i = 0; i < leagueSettings.rosterSettings.benchSize; i++) {
      roster.push({
        position: RosterPosition.BENCH,
        player: null,
        isLocked: false,
      });
    }

    // Add IR slots
    for (let i = 0; i < leagueSettings.rosterSettings.irSlots; i++) {
      roster.push({
        position: RosterPosition.IR,
        player: null,
        isLocked: false,
      });
    }

    const budget: BudgetInfo = {
      total: leagueSettings.budget || 200,
      spent: 0,
      remaining: leagueSettings.budget || 200,
      projectedSpend: 0,
    };

    return {
      name: teamName,
      budget,
      roster,
      draftHistory: [],
    };
  }

  private addPlayerToTeam(
    team: MyTeam,
    player: Player,
    cost: number,
    draftPick: DraftPick
  ): MyTeam {
    const updatedTeam = { ...team };

    // Update budget
    updatedTeam.budget = {
      ...team.budget,
      spent: team.budget.spent + cost,
      remaining: team.budget.remaining - cost,
    };

    // Find appropriate roster slot
    const availableSlot = this.findBestRosterSlot(team.roster, player);
    if (availableSlot) {
      updatedTeam.roster = team.roster.map(slot =>
        slot === availableSlot ? { ...slot, player, isLocked: true } : slot
      );
    }

    // Add to draft history
    updatedTeam.draftHistory = [...team.draftHistory, draftPick];

    return updatedTeam;
  }

  private findBestRosterSlot(
    roster: RosterSlot[],
    player: Player
  ): RosterSlot | null {
    // First, try to find exact position match
    const exactMatch = roster.find(
      slot =>
        slot.position.toString() === player.position.toString() && !slot.player
    );
    if (exactMatch) return exactMatch;

    // Then try FLEX positions for eligible players
    if ([Position.RB, Position.WR, Position.TE].includes(player.position)) {
      const flexSlot = roster.find(
        slot => slot.position === RosterPosition.FLEX && !slot.player
      );
      if (flexSlot) return flexSlot;

      const superFlexSlot = roster.find(
        slot => slot.position === RosterPosition.SUPERFLEX && !slot.player
      );
      if (superFlexSlot) return superFlexSlot;
    }

    // QB can go in SUPERFLEX
    if (player.position === Position.QB) {
      const superFlexSlot = roster.find(
        slot => slot.position === RosterPosition.SUPERFLEX && !slot.player
      );
      if (superFlexSlot) return superFlexSlot;
    }

    // Finally, use bench
    const benchSlot = roster.find(
      slot => slot.position === RosterPosition.BENCH && !slot.player
    );
    return benchSlot || null;
  }

  private getRemainingRosterSlots(team: MyTeam): number {
    return team.roster.filter(slot => !slot.player).length;
  }

  private calculateInitialScarcity(
    players: Player[],
    leagueSettings: LeagueSettings
  ): PositionScarcity[] {
    const positions = Object.values(Position);
    return positions.map(position =>
      this.valueCalculator.calculatePositionScarcity(
        position,
        { availablePlayers: players } as DraftState,
        leagueSettings
      )
    );
  }

  private updatePositionScarcity(
    availablePlayers: Player[],
    leagueSettings: LeagueSettings
  ): PositionScarcity[] {
    const positions = Object.values(Position);
    return positions.map(position =>
      this.valueCalculator.calculatePositionScarcity(
        position,
        { availablePlayers } as DraftState,
        leagueSettings
      )
    );
  }
}
