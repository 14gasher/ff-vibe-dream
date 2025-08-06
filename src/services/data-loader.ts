import { SleeperApiClient } from '../api/sleeper-client.js';
import { EspnApiClient } from '../api/espn-client.js';
import { DatabaseService } from '../database/database.js';
import type { Player, PlayerProjections } from '../types/index.js';

export interface DataLoadOptions {
  includeSleeper?: boolean;
  includeEspn?: boolean;
  season?: number;
  forceRefresh?: boolean;
}

export interface DataLoadResult {
  success: boolean;
  playersLoaded: number;
  errors: string[];
  duration: number;
  sources: string[];
}

export class DataLoaderService {
  private readonly sleeperClient: SleeperApiClient;
  private readonly espnClient: EspnApiClient;
  private readonly database: DatabaseService;

  constructor(database?: DatabaseService) {
    this.sleeperClient = new SleeperApiClient();
    this.espnClient = new EspnApiClient();
    this.database = database || DatabaseService.getInstance();
  }

  public async loadAllData(
    options: DataLoadOptions = {}
  ): Promise<DataLoadResult> {
    const startTime = Date.now();
    const result: DataLoadResult = {
      success: false,
      playersLoaded: 0,
      errors: [],
      duration: 0,
      sources: [],
    };

    const {
      includeSleeper = true,
      includeEspn = true,
      season = new Date().getFullYear(),
      forceRefresh = false,
    } = options;

    try {
      // Check if we need to refresh data
      if (!forceRefresh && !this.shouldRefreshData()) {
        result.success = true;
        result.duration = Date.now() - startTime;
        return result;
      }

      let allPlayers: Player[] = [];

      // Load from Sleeper (primary source)
      if (includeSleeper) {
        try {
          console.log('Loading player data from Sleeper...');
          this.database.updateDataMetadata('sleeper', 0, 'loading');

          const sleeperPlayers = await this.sleeperClient.getAllPlayers();
          const sleeperProjections =
            await this.sleeperClient.getPlayerProjections(season);

          // Enrich Sleeper players with projections
          const enrichedPlayers = this.enrichPlayersWithProjections(
            sleeperPlayers,
            sleeperProjections
          );
          allPlayers = enrichedPlayers;

          this.database.updateDataMetadata(
            'sleeper',
            enrichedPlayers.length,
            'success'
          );
          result.sources.push('sleeper');

          console.log(`Loaded ${enrichedPlayers.length} players from Sleeper`);
        } catch (error) {
          const errorMsg = `Sleeper API error: ${error}`;
          result.errors.push(errorMsg);
          this.database.updateDataMetadata('sleeper', 0, 'error', errorMsg);
          console.error(errorMsg);
        }
      }

      // Enrich with ESPN data
      if (includeEspn && allPlayers.length > 0) {
        try {
          console.log('Enriching with ESPN data...');
          this.database.updateDataMetadata('espn', 0, 'loading');

          const espnAuctionValues =
            await this.espnClient.getAuctionValues(season);
          const espnAdp =
            await this.espnClient.getAverageDraftPositions(season);

          allPlayers = this.enrichPlayersWithEspnData(
            allPlayers,
            espnAuctionValues,
            espnAdp
          );

          this.database.updateDataMetadata(
            'espn',
            allPlayers.length,
            'success'
          );
          result.sources.push('espn');

          console.log(`Enriched players with ESPN data`);
        } catch (error) {
          const errorMsg = `ESPN API error: ${error}`;
          result.errors.push(errorMsg);
          this.database.updateDataMetadata('espn', 0, 'error', errorMsg);
          console.error(errorMsg);
        }
      }

      // Validate and save to database
      if (allPlayers.length > 0) {
        console.log('Saving players to database...');
        const validPlayers = this.validatePlayers(allPlayers);

        if (validPlayers.length > 0) {
          this.database.insertPlayers(validPlayers);
          result.playersLoaded = validPlayers.length;
          result.success = true;

          console.log(
            `Successfully saved ${validPlayers.length} players to database`
          );
        } else {
          result.errors.push('No valid players found after validation');
        }
      } else {
        result.errors.push('No players loaded from any source');
      }
    } catch (error) {
      const errorMsg = `Data loading failed: ${error}`;
      result.errors.push(errorMsg);
      console.error(errorMsg);
    }

    result.duration = Date.now() - startTime;
    return result;
  }

  public async refreshPlayerData(playerId: string): Promise<Player | null> {
    try {
      // Try to get updated data from Sleeper first
      const sleeperPlayers = await this.sleeperClient.getAllPlayers();
      const player = sleeperPlayers.find(p => p.id === playerId);

      if (player) {
        this.database.insertPlayer(player);
        return player;
      }

      return null;
    } catch (error) {
      console.error(`Error refreshing player ${playerId}:`, error);
      return null;
    }
  }

  private shouldRefreshData(): boolean {
    const sleeperMeta = this.database.getDataMetadata('sleeper');

    if (!sleeperMeta) return true;

    const lastUpdate = new Date(sleeperMeta.last_updated);
    const hoursSinceUpdate =
      (Date.now() - lastUpdate.getTime()) / (1000 * 60 * 60);

    // Refresh if data is older than 6 hours
    return hoursSinceUpdate > 6;
  }

  private enrichPlayersWithProjections(
    players: Player[],
    projections: Map<string, PlayerProjections>
  ): Player[] {
    return players.map(player => {
      const projection = projections.get(player.id);
      if (projection) {
        return {
          ...player,
          projections: projection,
          stats: {
            ...player.stats,
            seasonTotal: projection,
          },
        };
      }
      return player;
    });
  }

  private enrichPlayersWithEspnData(
    players: Player[],
    auctionValues: Map<number, number>,
    adpData: Map<number, number>
  ): Player[] {
    return players.map(player => {
      // Try to match by name (simplified matching)
      const espnId = this.findEspnIdByName(player.name);

      if (espnId) {
        const auctionValue = auctionValues.get(espnId);
        const adp = adpData.get(espnId);

        return {
          ...player,
          consensusValue: auctionValue || player.consensusValue,
          adp: adp || player.adp,
        };
      }

      return player;
    });
  }

  private findEspnIdByName(_playerName: string): number | null {
    // This is a simplified implementation
    // In a real implementation, you'd want a more sophisticated matching algorithm
    // or maintain a mapping table between Sleeper and ESPN player IDs
    return null;
  }

  private validatePlayers(players: Player[]): Player[] {
    return players.filter(player => {
      // Basic validation rules
      if (!player.id || !player.name || !player.position) {
        return false;
      }

      if (!player.projections || player.projections.fantasyPoints < 0) {
        return false;
      }

      if (player.adp < 0 || player.adp > 1000) {
        return false;
      }

      return true;
    });
  }

  public async getDataLoadStatus(): Promise<{
    sleeper: any;
    espn: any;
    lastRefresh: Date | null;
    needsRefresh: boolean;
  }> {
    const sleeperMeta = this.database.getDataMetadata('sleeper');
    const espnMeta = this.database.getDataMetadata('espn');

    return {
      sleeper: sleeperMeta,
      espn: espnMeta,
      lastRefresh: sleeperMeta ? new Date(sleeperMeta.last_updated) : null,
      needsRefresh: this.shouldRefreshData(),
    };
  }
}
