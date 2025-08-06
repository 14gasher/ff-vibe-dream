import axios from 'axios';
import type { AxiosInstance } from 'axios';

interface EspnPlayerData {
  id: number;
  fullName: string;
  defaultPositionId: number;
  proTeamId: number;
  stats?: Array<{
    seasonId: number;
    statSourceId: number;
    statSplitTypeId: number;
    stats: Record<string, number>;
  }>;
  ownership?: {
    percentOwned: number;
    percentChange: number;
    auctionValueAverage: number;
    averageDraftPosition: number;
  };
}

interface EspnTeam {
  id: number;
  location: string;
  nickname: string;
  abbreviation: string;
  byeWeek: number;
}

export class EspnApiClient {
  private readonly client: AxiosInstance;
  private readonly baseUrl = 'https://fantasy.espn.com/apis/v3/games/ffl';

  constructor() {
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'User-Agent': 'fantasy-football-draft-helper/1.0.0',
      },
    });
  }

  public async getPlayerData(
    season: number = new Date().getFullYear()
  ): Promise<EspnPlayerData[]> {
    try {
      const response = await this.client.get(
        `/seasons/${season}/segments/0/leaguedefaults/1`,
        {
          params: {
            view: ['kona_player_info', 'kona_playercard'],
          },
        }
      );

      return response.data.players || [];
    } catch (error) {
      console.error('Error fetching player data from ESPN:', error);
      throw new Error(`Failed to fetch player data from ESPN: ${error}`);
    }
  }

  public async getAuctionValues(
    season: number = new Date().getFullYear()
  ): Promise<Map<number, number>> {
    try {
      const response = await this.client.get(
        `/seasons/${season}/segments/0/leaguedefaults/1`,
        {
          params: {
            view: 'kona_player_info',
          },
        }
      );

      const auctionValues = new Map<number, number>();

      if (response.data.players) {
        for (const player of response.data.players) {
          if (player.ownership?.auctionValueAverage) {
            auctionValues.set(player.id, player.ownership.auctionValueAverage);
          }
        }
      }

      return auctionValues;
    } catch (error) {
      console.error('Error fetching auction values from ESPN:', error);
      return new Map();
    }
  }

  public async getAverageDraftPositions(
    season: number = new Date().getFullYear()
  ): Promise<Map<number, number>> {
    try {
      const response = await this.client.get(
        `/seasons/${season}/segments/0/leaguedefaults/1`,
        {
          params: {
            view: 'kona_player_info',
          },
        }
      );

      const adpMap = new Map<number, number>();

      if (response.data.players) {
        for (const player of response.data.players) {
          if (player.ownership?.averageDraftPosition) {
            adpMap.set(player.id, player.ownership.averageDraftPosition);
          }
        }
      }

      return adpMap;
    } catch (error) {
      console.error('Error fetching ADP from ESPN:', error);
      return new Map();
    }
  }

  public async getTeamData(
    season: number = new Date().getFullYear()
  ): Promise<Map<number, EspnTeam>> {
    try {
      const response = await this.client.get(
        `/seasons/${season}/segments/0/leaguedefaults/1`,
        {
          params: {
            view: 'proTeamSchedules_wl',
          },
        }
      );

      const teamMap = new Map<number, EspnTeam>();

      if (response.data.settings?.proTeams) {
        for (const team of response.data.settings.proTeams) {
          teamMap.set(team.id, {
            id: team.id,
            location: team.location,
            nickname: team.nickname,
            abbreviation: team.abbreviation,
            byeWeek: team.byeWeek,
          });
        }
      }

      return teamMap;
    } catch (error) {
      console.error('Error fetching team data from ESPN:', error);
      return new Map();
    }
  }

  public async getOwnershipData(
    season: number = new Date().getFullYear()
  ): Promise<Map<number, { percentOwned: number; percentChange: number }>> {
    try {
      const response = await this.client.get(
        `/seasons/${season}/segments/0/leaguedefaults/1`,
        {
          params: {
            view: 'kona_player_info',
          },
        }
      );

      const ownershipMap = new Map<
        number,
        { percentOwned: number; percentChange: number }
      >();

      if (response.data.players) {
        for (const player of response.data.players) {
          if (player.ownership) {
            ownershipMap.set(player.id, {
              percentOwned: player.ownership.percentOwned || 0,
              percentChange: player.ownership.percentChange || 0,
            });
          }
        }
      }

      return ownershipMap;
    } catch (error) {
      console.error('Error fetching ownership data from ESPN:', error);
      return new Map();
    }
  }

  public mapEspnPositionToPosition(espnPositionId: number): string | null {
    const positionMap: Record<number, string> = {
      1: 'QB',
      2: 'RB',
      3: 'WR',
      4: 'TE',
      5: 'K',
      16: 'DST',
    };

    return positionMap[espnPositionId] || null;
  }

  public mapEspnTeamIdToAbbreviation(espnTeamId: number): string {
    const teamMap: Record<number, string> = {
      1: 'ATL',
      2: 'BUF',
      3: 'CHI',
      4: 'CIN',
      5: 'CLE',
      6: 'DAL',
      7: 'DEN',
      8: 'DET',
      9: 'GB',
      10: 'TEN',
      11: 'IND',
      12: 'KC',
      13: 'LV',
      14: 'LAR',
      15: 'MIA',
      16: 'MIN',
      17: 'NE',
      18: 'NO',
      19: 'NYG',
      20: 'NYJ',
      21: 'PHI',
      22: 'ARI',
      23: 'PIT',
      24: 'LAC',
      25: 'SF',
      26: 'SEA',
      27: 'TB',
      28: 'WAS',
      29: 'CAR',
      30: 'JAX',
      33: 'BAL',
      34: 'HOU',
    };

    return teamMap[espnTeamId] || 'FA';
  }
}
