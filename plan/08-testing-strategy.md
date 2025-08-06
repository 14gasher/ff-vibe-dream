# Testing Strategy

## Testing Philosophy

### Testing Pyramid
```
                    /\
                   /  \
                  / E2E \
                 /______\
                /        \
               /Integration\
              /__________\
             /            \
            /     Unit     \
           /________________\
```

- **Unit Tests (70%)**: Fast, isolated tests for individual functions and classes
- **Integration Tests (20%)**: Test component interactions and data flow
- **End-to-End Tests (10%)**: Full workflow testing from user perspective

### Test-Driven Development (TDD)
1. Write failing test first
2. Implement minimal code to pass
3. Refactor while keeping tests green
4. Repeat for each feature

## Unit Testing Strategy

### Core Business Logic Tests
```typescript
// Example: Recommendation Engine Tests
describe('RecommendationEngine', () => {
  let engine: RecommendationEngine;
  let mockDataService: jest.Mocked<FantasyDataService>;
  
  beforeEach(() => {
    mockDataService = createMockDataService();
    engine = new RecommendationEngine(mockDataService);
  });
  
  describe('calculateValueScore', () => {
    it('should return high score for undervalued players', () => {
      const player = createMockPlayer({
        projectedPoints: 300,
        auctionValue: 20,
        position: Position.RB
      });
      
      const score = engine.calculateValueScore(player, mockDraftState);
      
      expect(score).toBeGreaterThan(20);
    });
    
    it('should return low score for overvalued players', () => {
      const player = createMockPlayer({
        projectedPoints: 100,
        auctionValue: 50,
        position: Position.RB
      });
      
      const score = engine.calculateValueScore(player, mockDraftState);
      
      expect(score).toBeLessThan(10);
    });
    
    it('should handle edge cases gracefully', () => {
      const player = createMockPlayer({
        projectedPoints: 0,
        auctionValue: 1,
        position: Position.QB
      });
      
      expect(() => {
        engine.calculateValueScore(player, mockDraftState);
      }).not.toThrow();
    });
  });
  
  describe('calculateNeedScore', () => {
    it('should prioritize missing starting positions', () => {
      const team = createMockTeam({
        roster: [
          { position: RosterPosition.QB, player: mockQB },
          { position: RosterPosition.RB, player: null }, // Missing RB
          { position: RosterPosition.WR, player: mockWR }
        ]
      });
      
      const rbPlayer = createMockPlayer({ position: Position.RB });
      const wrPlayer = createMockPlayer({ position: Position.WR });
      
      const rbScore = engine.calculateNeedScore(rbPlayer, team, mockLeagueSettings);
      const wrScore = engine.calculateNeedScore(wrPlayer, team, mockLeagueSettings);
      
      expect(rbScore).toBeGreaterThan(wrScore);
    });
  });
});
```

### API Client Tests
```typescript
describe('SleeperApiClient', () => {
  let client: SleeperApiClient;
  let mockFetch: jest.MockedFunction<typeof fetch>;
  
  beforeEach(() => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;
    client = new SleeperApiClient();
  });
  
  describe('getPlayers', () => {
    it('should fetch and normalize player data', async () => {
      const mockResponse = {
        '1': { player_id: '1', first_name: 'Josh', last_name: 'Allen' }
      };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      } as Response);
      
      const result = await client.getPlayers();
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.sleeper.app/v1/players/nfl'
      );
    });
    
    it('should handle API errors gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500
      } as Response);
      
      await expect(client.getPlayers()).rejects.toThrow('Sleeper API error: 500');
    });
    
    it('should respect rate limits', async () => {
      const startTime = Date.now();
      
      // Make multiple requests
      const promises = Array(5).fill(null).map(() => client.getPlayers());
      
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({})
      } as Response);
      
      await Promise.all(promises);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should take some time due to rate limiting
      expect(duration).toBeGreaterThan(100);
    });
  });
});
```

### Data Model Tests
```typescript
describe('Player Data Validation', () => {
  it('should validate correct player data', () => {
    const validPlayer = {
      id: '1',
      name: 'Josh Allen',
      position: Position.QB,
      team: 'BUF',
      byeWeek: 7,
      projections: {
        fantasyPoints: 350,
        gamesPlayed: 17
      },
      adp: 5,
      auctionValue: 45,
      injuryStatus: InjuryStatus.HEALTHY,
      lastUpdated: new Date()
    };
    
    const result = PlayerSchema.safeParse(validPlayer);
    expect(result.success).toBe(true);
  });
  
  it('should reject invalid player data', () => {
    const invalidPlayer = {
      id: '1',
      name: 'Josh Allen',
      position: 'INVALID_POSITION',
      // Missing required fields
    };
    
    const result = PlayerSchema.safeParse(invalidPlayer);
    expect(result.success).toBe(false);
    expect(result.error?.issues).toHaveLength(6); // Count of validation errors
  });
});
```

## Integration Testing

### API Integration Tests
```typescript
describe('FantasyDataService Integration', () => {
  let dataService: FantasyDataService;
  let testServer: MockServer;
  
  beforeAll(async () => {
    testServer = await startMockServer();
    dataService = new FantasyDataService({
      sleeper: { baseUrl: testServer.url },
      espn: { baseUrl: testServer.url }
    });
  });
  
  afterAll(async () => {
    await testServer.stop();
  });
  
  it('should merge data from multiple sources', async () => {
    // Set up mock responses
    testServer.get('/players/nfl').reply(200, mockSleeperPlayers);
    testServer.get('/seasons/2024/segments/0/leaguedefaults/1').reply(200, mockEspnPlayers);
    
    const players = await dataService.getAllPlayers(2024);
    
    expect(players).toHaveLength(100); // Expected merged count
    expect(players[0]).toHaveProperty('source');
    expect(players.some(p => p.source === DataSource.SLEEPER)).toBe(true);
    expect(players.some(p => p.source === DataSource.ESPN)).toBe(true);
  });
  
  it('should handle partial API failures gracefully', async () => {
    // Sleeper succeeds, ESPN fails
    testServer.get('/players/nfl').reply(200, mockSleeperPlayers);
    testServer.get('/seasons/2024/segments/0/leaguedefaults/1').reply(500);
    
    const players = await dataService.getAllPlayers(2024);
    
    expect(players.length).toBeGreaterThan(0); // Should still return Sleeper data
    expect(players.every(p => p.source === DataSource.SLEEPER)).toBe(true);
  });
});
```

### Database Integration Tests
```typescript
describe('Data Persistence', () => {
  let db: Database;
  
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  
  afterEach(async () => {
    await db.close();
  });
  
  it('should store and retrieve player data', async () => {
    const player = createMockPlayer();
    
    await db.players.insert(player);
    const retrieved = await db.players.findById(player.id);
    
    expect(retrieved).toEqual(player);
  });
  
  it('should handle concurrent updates correctly', async () => {
    const player = createMockPlayer();
    await db.players.insert(player);
    
    // Simulate concurrent updates
    const updates = Array(10).fill(null).map((_, i) => 
      db.players.update(player.id, { auctionValue: i })
    );
    
    await Promise.all(updates);
    
    const final = await db.players.findById(player.id);
    expect(final.auctionValue).toBeGreaterThanOrEqual(0);
    expect(final.auctionValue).toBeLessThan(10);
  });
});
```

## End-to-End Testing

### CLI Workflow Tests
```typescript
describe('CLI Draft Workflow', () => {
  let cli: CLIApplication;
  
  beforeEach(() => {
    cli = new CLIApplication();
  });
  
  it('should complete full draft workflow', async () => {
    // Start draft
    const startResult = await cli.execute(['draft', 'start', '--league', 'test-league']);
    expect(startResult.exitCode).toBe(0);
    expect(startResult.output).toContain('Draft started');
    
    // Get recommendations
    const recommendResult = await cli.execute(['draft', 'recommend']);
    expect(recommendResult.exitCode).toBe(0);
    expect(recommendResult.output).toContain('Top Recommendations');
    
    // Make a pick
    const pickResult = await cli.execute(['draft', 'pick', 'Josh Allen', '--price', '45']);
    expect(pickResult.exitCode).toBe(0);
    expect(pickResult.output).toContain('Drafted Josh Allen');
    
    // Check team status
    const statusResult = await cli.execute(['team', 'status']);
    expect(statusResult.exitCode).toBe(0);
    expect(statusResult.output).toContain('Josh Allen');
  });
  
  it('should handle invalid commands gracefully', async () => {
    const result = await cli.execute(['invalid', 'command']);
    
    expect(result.exitCode).toBe(1);
    expect(result.output).toContain('Unknown command');
  });
});
```

### Web Interface Tests (with Playwright)
```typescript
import { test, expect } from '@playwright/test';

test.describe('Draft Interface', () => {
  test('should allow user to start draft and make picks', async ({ page }) => {
    await page.goto('/');
    
    // Start new draft
    await page.click('[data-testid="start-draft"]');
    await page.fill('[data-testid="league-name"]', 'Test League');
    await page.click('[data-testid="confirm-start"]');
    
    // Verify draft started
    await expect(page.locator('[data-testid="draft-status"]')).toContainText('Active');
    
    // View recommendations
    const recommendations = page.locator('[data-testid="recommendation-list"]');
    await expect(recommendations).toBeVisible();
    
    // Make a pick
    await page.click('[data-testid="recommendation-item"]:first-child [data-testid="draft-button"]');
    await page.fill('[data-testid="bid-amount"]', '45');
    await page.click('[data-testid="confirm-pick"]');
    
    // Verify pick was recorded
    await expect(page.locator('[data-testid="team-roster"]')).toContainText('Josh Allen');
  });
  
  test('should update recommendations in real-time', async ({ page }) => {
    await page.goto('/draft/active');
    
    const initialRecommendations = await page.locator('[data-testid="recommendation-item"]').count();
    
    // Simulate external pick
    await page.evaluate(() => {
      window.mockWebSocket.send(JSON.stringify({
        type: 'PLAYER_DRAFTED',
        player: { id: '1', name: 'Josh Allen' }
      }));
    });
    
    // Wait for UI update
    await page.waitForTimeout(1000);
    
    const updatedRecommendations = await page.locator('[data-testid="recommendation-item"]').count();
    expect(updatedRecommendations).toBeLessThan(initialRecommendations);
  });
});
```

## Performance Testing

### Load Testing
```typescript
describe('Performance Tests', () => {
  it('should handle recommendation calculation under load', async () => {
    const dataService = new FantasyDataService();
    const engine = new RecommendationEngine(dataService);
    
    const players = await dataService.getAllPlayers();
    const team = createMockTeam();
    const draftState = createMockDraftState();
    
    const startTime = Date.now();
    
    // Calculate recommendations for 100 concurrent requests
    const promises = Array(100).fill(null).map(() =>
      engine.getRecommendations(team, draftState, { limit: 10 })
    );
    
    const results = await Promise.all(promises);
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    expect(duration).toBeLessThan(5000); // Should complete in under 5 seconds
    expect(results.every(r => r.length === 10)).toBe(true);
  });
  
  it('should maintain memory usage under limits', async () => {
    const initialMemory = process.memoryUsage().heapUsed;
    
    // Perform memory-intensive operations
    for (let i = 0; i < 1000; i++) {
      const players = await dataService.getAllPlayers();
      const recommendations = await engine.getRecommendations(mockTeam, mockDraftState);
    }
    
    // Force garbage collection
    if (global.gc) global.gc();
    
    const finalMemory = process.memoryUsage().heapUsed;
    const memoryIncrease = finalMemory - initialMemory;
    
    // Memory increase should be reasonable (less than 50MB)
    expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
  });
});
```

## Test Utilities and Mocks

### Mock Data Factories
```typescript
export function createMockPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: faker.datatype.uuid(),
    name: faker.name.fullName(),
    position: faker.helpers.arrayElement(Object.values(Position)),
    team: faker.helpers.arrayElement(['BUF', 'KC', 'TB', 'GB']),
    byeWeek: faker.datatype.number({ min: 1, max: 18 }),
    projections: {
      fantasyPoints: faker.datatype.number({ min: 50, max: 400 }),
      gamesPlayed: 17
    },
    stats: {
      weeklyStats: [],
      seasonTotal: { fantasyPoints: 0, gamesPlayed: 0 }
    },
    adp: faker.datatype.number({ min: 1, max: 300 }),
    auctionValue: faker.datatype.number({ min: 1, max: 60 }),
    injuryStatus: InjuryStatus.HEALTHY,
    isRookie: faker.datatype.boolean(),
    yearsExperience: faker.datatype.number({ min: 0, max: 15 }),
    lastUpdated: new Date(),
    source: DataSource.SLEEPER,
    ...overrides
  };
}

export function createMockTeam(overrides: Partial<FantasyTeam> = {}): FantasyTeam {
  return {
    id: faker.datatype.uuid(),
    name: faker.company.name(),
    owner: faker.name.fullName(),
    budget: {
      total: 200,
      spent: faker.datatype.number({ min: 0, max: 200 }),
      remaining: 150,
      projectedSpend: 200
    },
    roster: [],
    draftHistory: [],
    ...overrides
  };
}
```

### Test Configuration
```typescript
// jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/types/**',
    '!src/**/*.test.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testTimeout: 10000
};
```

## Continuous Integration

### GitHub Actions Workflow
```yaml
name: Test Suite

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    strategy:
      matrix:
        node-version: [18, 20]
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run linting
        run: npm run lint
      
      - name: Run type checking
        run: npm run type-check
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Run integration tests
        run: npm run test:integration
      
      - name: Run E2E tests
        run: npm run test:e2e
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          file: ./coverage/lcov.info
```

## Quality Gates

### Pre-commit Hooks
- Lint and format code
- Run unit tests
- Type checking
- Commit message validation

### Pull Request Requirements
- All tests passing
- Code coverage >80%
- No TypeScript errors
- Peer review approval

### Release Criteria
- All test suites passing
- Performance benchmarks met
- Security scan clean
- Documentation updated