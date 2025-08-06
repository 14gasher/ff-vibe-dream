import axios from 'axios';
import type { AxiosInstance } from 'axios';
import type { Player, PlayerProjections } from '../types/index.js';
import { Position, InjuryStatus, DataSource } from '../types/enums.js';

interface SleeperPlayer {
  player_id: string;
  first_name: string;
  last_name: string;
  position: string;
  team: string;
  bye_week: number;
  injury_status: string;
  years_exp: number;
  age: number;
  fantasy_positions: string[];
  search_full_name: string;
  search_first_name: string;
  search_last_name: string;
  search_rank: number;
  depth_chart_position: number;
  depth_chart_order: number;
  status: string;
  sport: string;
  active: boolean;
}

interface SleeperProjections {
  player_id: string;
  stats: {
    [key: string]: number;
  };
}

export class SleeperApiClient {
  private readonly client: AxiosInstance;
  private readonly baseUrl = 'https://api.sleeper.app/v1';

  constructor() {
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'User-Agent': 'fantasy-football-draft-helper/1.0.0',
      },
    });
  }

  public async getAllPlayers(): Promise<Player[]> {
    try {
      const response = await this.client.get('/players/nfl');
      const sleeperPlayers: Record<string, SleeperPlayer> = response.data;

      const players: Player[] = [];

      for (const [playerId, sleeperPlayer] of Object.entries(sleeperPlayers)) {
        if (!this.isValidPlayer(sleeperPlayer)) {
          continue;
        }

        const player = this.mapSleeperPlayerToPlayer(playerId, sleeperPlayer);
        if (player) {
          players.push(player);
        }
      }

      return players;
    } catch (error) {
      console.error('Error fetching players from Sleeper:', error);
      throw new Error(`Failed to fetch players from Sleeper: ${error}`);
    }
  }

  public async getPlayerProjections(
    season: number = new Date().getFullYear()
  ): Promise<Map<string, PlayerProjections>> {
    try {
      const response = await this.client.get(
        `/projections/nfl/${season}/regular`
      );
      const projections: Record<string, SleeperProjections> = response.data;

      const playerProjections = new Map<string, PlayerProjections>();

      for (const [playerId, projection] of Object.entries(projections)) {
        const mappedProjections = this.mapSleeperProjections(projection);
        if (mappedProjections) {
          playerProjections.set(playerId, mappedProjections);
        }
      }

      return playerProjections;
    } catch (error) {
      console.error('Error fetching projections from Sleeper:', error);
      return new Map();
    }
  }

  public async getTrendingPlayers(
    type: 'add' | 'drop' = 'add',
    lookback_hours: number = 24,
    limit: number = 25
  ): Promise<string[]> {
    try {
      const response = await this.client.get(`/players/nfl/trending/${type}`, {
        params: { lookback_hours, limit },
      });

      return response.data.map((item: any) => item.player_id);
    } catch (error) {
      console.error('Error fetching trending players from Sleeper:', error);
      return [];
    }
  }

  private isValidPlayer(player: SleeperPlayer): boolean {
    return (
      Boolean(player.active) &&
      player.sport === 'nfl' &&
      Boolean(player.position) &&
      ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].includes(player.position) &&
      Boolean(player.team) &&
      Boolean(player.first_name) &&
      Boolean(player.last_name)
    );
  }

  private mapSleeperPlayerToPlayer(
    playerId: string,
    sleeperPlayer: SleeperPlayer
  ): Player | null {
    try {
      const position = this.mapPosition(sleeperPlayer.position);
      if (!position) return null;

      const injuryStatus = this.mapInjuryStatus(sleeperPlayer.injury_status);
      const team = sleeperPlayer.team || 'FA';

      return {
        id: playerId,
        name: `${sleeperPlayer.first_name} ${sleeperPlayer.last_name}`.trim(),
        position,
        team,
        byeWeek: sleeperPlayer.bye_week || 0,
        adp: sleeperPlayer.search_rank || 999,
        consensusValue: 0, // Will be enriched later
        injuryStatus,
        isRookie: (sleeperPlayer.years_exp || 0) === 0,
        yearsExperience: sleeperPlayer.years_exp || 0,
        lastUpdated: new Date(),
        dataSource: DataSource.SLEEPER,
        projections: {
          fantasyPoints: 0,
          gamesPlayed: 17,
        },
        stats: {
          weeklyStats: [],
          seasonTotal: {
            fantasyPoints: 0,
            gamesPlayed: 17,
          },
        },
        historicalData: {
          previousSeasons: [],
          valueConsistency: 0,
          trendDirection: 'stable',
        },
        draftData: {
          status: 'available',
        },
      } as Player;
    } catch (error) {
      console.error(`Error mapping Sleeper player ${playerId}:`, error);
      return null;
    }
  }

  private mapSleeperProjections(
    projection: SleeperProjections
  ): PlayerProjections | null {
    try {
      const stats = projection.stats;

      return {
        passingYards: stats.pass_yd || 0,
        passingTDs: stats.pass_td || 0,
        interceptions: stats.pass_int || 0,
        rushingYards: stats.rush_yd || 0,
        rushingTDs: stats.rush_td || 0,
        receptions: stats.rec || 0,
        receivingYards: stats.rec_yd || 0,
        receivingTDs: stats.rec_td || 0,
        fumbles: stats.fum_lost || 0,
        fantasyPoints:
          stats.pts_ppr || stats.pts_half_ppr || stats.pts_std || 0,
        gamesPlayed: 17,
      };
    } catch (error) {
      console.error('Error mapping Sleeper projections:', error);
      return null;
    }
  }

  private mapPosition(sleeperPosition: string): Position | null {
    const positionMap: Record<string, Position> = {
      QB: Position.QB,
      RB: Position.RB,
      WR: Position.WR,
      TE: Position.TE,
      K: Position.K,
      DEF: Position.DST,
    };

    return positionMap[sleeperPosition] || null;
  }

  private mapInjuryStatus(sleeperStatus: string): InjuryStatus {
    if (!sleeperStatus) return InjuryStatus.HEALTHY;

    const statusMap: Record<string, InjuryStatus> = {
      Healthy: InjuryStatus.HEALTHY,
      Questionable: InjuryStatus.QUESTIONABLE,
      Doubtful: InjuryStatus.DOUBTFUL,
      Out: InjuryStatus.OUT,
      IR: InjuryStatus.IR,
      PUP: InjuryStatus.PUP,
    };

    return statusMap[sleeperStatus] || InjuryStatus.HEALTHY;
  }
}
