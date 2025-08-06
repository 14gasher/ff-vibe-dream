# API Integration Strategy

## API Client Architecture

### Base API Client
```typescript
abstract class BaseApiClient {
  protected baseUrl: string;
  protected apiKey?: string;
  protected rateLimiter: RateLimiter;
  protected cache: CacheManager;
  
  constructor(config: ApiConfig) {
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.rateLimiter = new RateLimiter(config.rateLimit);
    this.cache = new CacheManager(config.cache);
  }
  
  protected async makeRequest<T>(
    endpoint: string,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    await this.rateLimiter.waitForSlot();
    
    const cacheKey = this.generateCacheKey(endpoint, options);
    const cached = await this.cache.get<T>(cacheKey);
    
    if (cached && !this.isCacheExpired(cached)) {
      return cached;
    }
    
    try {
      const response = await this.executeRequest<T>(endpoint, options);
      await this.cache.set(cacheKey, response, this.getCacheTTL(endpoint));
      return response;
    } catch (error) {
      return this.handleError(error, endpoint);
    }
  }
  
  protected abstract executeRequest<T>(
    endpoint: string,
    options?: RequestOptions
  ): Promise<ApiResponse<T>>;
}
```

### Sleeper API Client
```typescript
class SleeperApiClient extends BaseApiClient {
  constructor() {
    super({
      baseUrl: 'https://api.sleeper.app/v1',
      rateLimit: { requests: 1000, window: 60000 }, // 1000 requests per minute
      cache: { defaultTTL: 300000 } // 5 minutes
    });
  }
  
  async getPlayers(): Promise<ApiResponse<Record<string, SleeperPlayer>>> {
    return this.makeRequest('/players/nfl');
  }
  
  async getPlayerStats(season: string): Promise<ApiResponse<Record<string, SleeperStats>>> {
    return this.makeRequest(`/stats/nfl/regular/${season}`);
  }
  
  async getPlayerProjections(season: string, week?: number): Promise<ApiResponse<Record<string, SleeperProjections>>> {
    const endpoint = week 
      ? `/projections/nfl/regular/${season}/${week}`
      : `/projections/nfl/regular/${season}`;
    return this.makeRequest(endpoint);
  }
  
  async getTrendingPlayers(type: 'add' | 'drop'): Promise<ApiResponse<SleeperTrendingPlayer[]>> {
    return this.makeRequest(`/players/nfl/trending/${type}`);
  }
  
  protected async executeRequest<T>(endpoint: string): Promise<ApiResponse<T>> {
    const response = await fetch(`${this.baseUrl}${endpoint}`);
    
    if (!response.ok) {
      throw new ApiError(`Sleeper API error: ${response.status}`, response.status);
    }
    
    const data = await response.json();
    
    return {
      data,
      success: true,
      timestamp: new Date(),
      source: DataSource.SLEEPER
    };
  }
}
```

### ESPN API Client (Unofficial)
```typescript
class EspnApiClient extends BaseApiClient {
  constructor() {
    super({
      baseUrl: 'https://fantasy.espn.com/apis/v3/games/ffl',
      rateLimit: { requests: 100, window: 60000 }, // Conservative rate limiting
      cache: { defaultTTL: 600000 } // 10 minutes
    });
  }
  
  async getPlayerInfo(season: number): Promise<ApiResponse<EspnPlayer[]>> {
    const endpoint = `/seasons/${season}/segments/0/leaguedefaults/1`;
    const params = {
      view: ['kona_player_info', 'player_waivers']
    };
    
    return this.makeRequest(endpoint, { params });
  }
  
  async getPlayerProjections(season: number): Promise<ApiResponse<EspnProjections[]>> {
    const endpoint = `/seasons/${season}/segments/0/leaguedefaults/1`;
    const params = {
      view: ['kona_player_info'],
      scoringPeriodId: 0 // Season projections
    };
    
    return this.makeRequest(endpoint, { params });
  }
  
  protected async executeRequest<T>(
    endpoint: string,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          value.forEach(v => url.searchParams.append(key, v));
        } else {
          url.searchParams.append(key, String(value));
        }
      });
    }
    
    const response = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Fantasy Football Draft Helper/1.0'
      }
    });
    
    if (!response.ok) {
      throw new ApiError(`ESPN API error: ${response.status}`, response.status);
    }
    
    const data = await response.json();
    
    return {
      data,
      success: true,
      timestamp: new Date(),
      source: DataSource.ESPN
    };
  }
}
```

## Data Normalization Layer

### Player Data Normalizer
```typescript
class PlayerDataNormalizer {
  static normalizeSleeperPlayer(sleeperPlayer: SleeperPlayer): Player {
    return {
      id: sleeperPlayer.player_id,
      name: `${sleeperPlayer.first_name} ${sleeperPlayer.last_name}`,
      position: this.normalizePosition(sleeperPlayer.position),
      team: sleeperPlayer.team as NFLTeam,
      byeWeek: sleeperPlayer.bye_week || 0,
      projections: {
        fantasyPoints: sleeperPlayer.fantasy_points_ppr || 0,
        gamesPlayed: 17 // Default assumption
      },
      stats: {
        weeklyStats: [],
        seasonTotal: {
          fantasyPoints: 0,
          gamesPlayed: 0
        }
      },
      adp: sleeperPlayer.adp || 999,
      auctionValue: sleeperPlayer.auction_value || 1,
      injuryStatus: this.normalizeInjuryStatus(sleeperPlayer.injury_status),
      isRookie: sleeperPlayer.years_exp === 0,
      yearsExperience: sleeperPlayer.years_exp || 0,
      lastUpdated: new Date(),
      source: DataSource.SLEEPER
    };
  }
  
  static normalizeEspnPlayer(espnPlayer: EspnPlayer): Player {
    return {
      id: espnPlayer.id.toString(),
      name: espnPlayer.fullName,
      position: this.normalizePosition(espnPlayer.defaultPositionId),
      team: espnPlayer.proTeamId as NFLTeam,
      byeWeek: espnPlayer.byeWeek || 0,
      projections: this.extractEspnProjections(espnPlayer),
      stats: this.extractEspnStats(espnPlayer),
      adp: espnPlayer.averageDraftPosition || 999,
      auctionValue: espnPlayer.auctionValue || 1,
      injuryStatus: this.normalizeEspnInjuryStatus(espnPlayer.injuryStatus),
      isRookie: espnPlayer.experience === 0,
      yearsExperience: espnPlayer.experience || 0,
      lastUpdated: new Date(),
      source: DataSource.ESPN
    };
  }
  
  private static normalizePosition(position: string | number): Position {
    if (typeof position === 'number') {
      // ESPN position IDs
      const positionMap: Record<number, Position> = {
        1: Position.QB,
        2: Position.RB,
        3: Position.WR,
        4: Position.TE,
        5: Position.K,
        16: Position.DST
      };
      return positionMap[position] || Position.RB;
    }
    
    // String positions (Sleeper format)
    return position.toUpperCase() as Position;
  }
}
```

## Unified Data Service

### Data Aggregation Service
```typescript
class FantasyDataService {
  private sleeperClient: SleeperApiClient;
  private espnClient: EspnApiClient;
  private cache: CacheManager;
  
  constructor() {
    this.sleeperClient = new SleeperApiClient();
    this.espnClient = new EspnApiClient();
    this.cache = new CacheManager();
  }
  
  async getAllPlayers(season: number = 2024): Promise<Player[]> {
    const cacheKey = `all_players_${season}`;
    const cached = await this.cache.get<Player[]>(cacheKey);
    
    if (cached && !this.isCacheExpired(cached, 3600000)) { // 1 hour TTL
      return cached;
    }
    
    try {
      // Fetch from multiple sources in parallel
      const [sleeperData, espnData] = await Promise.allSettled([
        this.sleeperClient.getPlayers(),
        this.espnClient.getPlayerInfo(season)
      ]);
      
      const players = this.mergePlayerData(sleeperData, espnData);
      await this.cache.set(cacheKey, players, 3600000);
      
      return players;
    } catch (error) {
      console.error('Error fetching player data:', error);
      return cached || []; // Return cached data if available
    }
  }
  
  async getPlayerProjections(season: number = 2024): Promise<Record<string, PlayerProjections>> {
    const [sleeperProjections, espnProjections] = await Promise.allSettled([
      this.sleeperClient.getPlayerProjections(season.toString()),
      this.espnClient.getPlayerProjections(season)
    ]);
    
    return this.mergeProjections(sleeperProjections, espnProjections);
  }
  
  async getAuctionValues(): Promise<Record<string, number>> {
    // Combine multiple sources for auction values
    const sources = await Promise.allSettled([
      this.getSleeperAuctionValues(),
      this.getExpertConsensusValues(),
      this.getHistoricalAuctionData()
    ]);
    
    return this.calculateConsensusValues(sources);
  }
  
  private mergePlayerData(
    sleeperResult: PromiseSettledResult<ApiResponse<Record<string, SleeperPlayer>>>,
    espnResult: PromiseSettledResult<ApiResponse<EspnPlayer[]>>
  ): Player[] {
    const players = new Map<string, Player>();
    
    // Process Sleeper data
    if (sleeperResult.status === 'fulfilled') {
      Object.values(sleeperResult.value.data).forEach(sleeperPlayer => {
        const player = PlayerDataNormalizer.normalizeSleeperPlayer(sleeperPlayer);
        players.set(player.id, player);
      });
    }
    
    // Merge ESPN data
    if (espnResult.status === 'fulfilled') {
      espnResult.value.data.forEach(espnPlayer => {
        const player = PlayerDataNormalizer.normalizeEspnPlayer(espnPlayer);
        const existing = players.get(player.id);
        
        if (existing) {
          // Merge data from both sources
          players.set(player.id, this.mergePlayerInfo(existing, player));
        } else {
          players.set(player.id, player);
        }
      });
    }
    
    return Array.from(players.values());
  }
}
```

## Error Handling and Resilience

### Circuit Breaker Pattern
```typescript
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  
  constructor(
    private threshold: number = 5,
    private timeout: number = 60000
  ) {}
  
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }
    
    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }
  
  private onSuccess(): void {
    this.failures = 0;
    this.state = 'CLOSED';
  }
  
  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.threshold) {
      this.state = 'OPEN';
    }
  }
}
```

### Retry Logic with Exponential Backoff
```typescript
class RetryHandler {
  static async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === maxRetries) {
          break;
        }
        
        const delay = baseDelay * Math.pow(2, attempt);
        await this.sleep(delay);
      }
    }
    
    throw lastError!;
  }
  
  private static sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

## Rate Limiting

### Token Bucket Rate Limiter
```typescript
class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  
  constructor(
    private maxTokens: number,
    private refillRate: number, // tokens per second
    private windowMs: number = 60000
  ) {
    this.tokens = maxTokens;
    this.lastRefill = Date.now();
  }
  
  async waitForSlot(): Promise<void> {
    this.refillTokens();
    
    if (this.tokens > 0) {
      this.tokens--;
      return;
    }
    
    // Wait for next token
    const waitTime = (1 / this.refillRate) * 1000;
    await new Promise(resolve => setTimeout(resolve, waitTime));
    return this.waitForSlot();
  }
  
  private refillTokens(): void {
    const now = Date.now();
    const timePassed = now - this.lastRefill;
    const tokensToAdd = Math.floor((timePassed / 1000) * this.refillRate);
    
    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}
```

## Configuration Management

### API Configuration
```typescript
interface ApiConfiguration {
  sleeper: {
    baseUrl: string;
    rateLimit: RateLimitConfig;
    cache: CacheConfig;
  };
  espn: {
    baseUrl: string;
    rateLimit: RateLimitConfig;
    cache: CacheConfig;
  };
  fantasyData: {
    baseUrl: string;
    apiKey: string;
    rateLimit: RateLimitConfig;
    cache: CacheConfig;
  };
}

const defaultApiConfig: ApiConfiguration = {
  sleeper: {
    baseUrl: 'https://api.sleeper.app/v1',
    rateLimit: { requests: 1000, windowMs: 60000 },
    cache: { defaultTTL: 300000, maxSize: 1000 }
  },
  espn: {
    baseUrl: 'https://fantasy.espn.com/apis/v3/games/ffl',
    rateLimit: { requests: 100, windowMs: 60000 },
    cache: { defaultTTL: 600000, maxSize: 500 }
  },
  fantasyData: {
    baseUrl: 'https://api.fantasydata.net/v3/nfl',
    apiKey: process.env.FANTASY_DATA_API_KEY || '',
    rateLimit: { requests: 1000, windowMs: 60000 },
    cache: { defaultTTL: 1800000, maxSize: 2000 }
  }
};
```