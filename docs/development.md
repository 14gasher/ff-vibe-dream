# Development Guide

This guide covers development setup, contribution guidelines, and best practices for the Fantasy Football Draft Helper project.

## Development Setup

### Prerequisites

- **Node.js**: Version 18.0.0 or higher
- **npm**: Version 8.0.0 or higher (or pnpm/yarn)
- **Git**: For version control
- **SQLite**: For database operations (included with Node.js)

### Initial Setup

1. **Clone the repository**:

   ```bash
   git clone <repository-url>
   cd fantasy-football-draft-helper
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Set up development environment**:

   ```bash
   # Create data directory
   mkdir -p data/cache data/backups

   # Copy environment template
   cp .env.example .env
   ```

4. **Run type checking**:

   ```bash
   npm run typecheck
   ```

5. **Run tests**:

   ```bash
   npm test
   ```

6. **Build the project**:
   ```bash
   npm run build
   ```

### Development Scripts

```bash
# Development mode with hot reload
npm run dev

# Build for production
npm run build

# Run tests
npm test
npm run test:watch
npm run test:coverage

# Code quality
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run typecheck

# Clean build artifacts
npm run clean
```

## Project Structure

```
fantasy-football-draft-helper/
├── src/                          # Source code
│   ├── api/                      # External API clients
│   │   ├── sleeper-client.ts
│   │   └── espn-client.ts
│   ├── database/                 # Database layer
│   │   ├── database.ts
│   │   └── schema.sql
│   ├── schemas/                  # Zod validation schemas
│   │   ├── player.ts
│   │   ├── draft.ts
│   │   └── league.ts
│   ├── services/                 # Business logic services
│   │   ├── data-loader.ts
│   │   ├── draft-manager.ts
│   │   ├── recommendation-engine.ts
│   │   └── value-calculator.ts
│   ├── types/                    # TypeScript type definitions
│   │   ├── player.ts
│   │   ├── draft.ts
│   │   └── enums.ts
│   └── cli.ts                    # CLI entry point
├── tests/                        # Test files
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── docs/                         # Documentation
├── data/                         # Local data storage
├── dist/                         # Built output
└── config files                  # Various config files
```

## Development Workflow

### Feature Development

1. **Create a feature branch**:

   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Write tests first** (TDD approach):

   ```bash
   # Create test file
   touch tests/unit/services/your-feature.test.ts

   # Write failing tests
   npm run test:watch
   ```

3. **Implement the feature**:
   - Follow existing code patterns
   - Add proper TypeScript types
   - Include JSDoc comments for public APIs

4. **Ensure code quality**:

   ```bash
   npm run lint
   npm run typecheck
   npm test
   ```

5. **Test manually**:

   ```bash
   npm run dev -- your-command
   ```

6. **Commit changes**:
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

### Bug Fixes

1. **Create a bug fix branch**:

   ```bash
   git checkout -b fix/bug-description
   ```

2. **Write a failing test** that reproduces the bug

3. **Fix the bug** and ensure the test passes

4. **Verify the fix** doesn't break existing functionality

5. **Commit with descriptive message**:
   ```bash
   git commit -m "fix: resolve issue with specific functionality"
   ```

## Code Standards

### TypeScript Guidelines

- **Strict Mode**: Always use TypeScript strict mode
- **Type Definitions**: Prefer interfaces over types for object shapes
- **Null Safety**: Use optional chaining and nullish coalescing
- **Generic Types**: Use generics for reusable components

```typescript
// ✅ Good
interface PlayerData {
  id: string;
  name: string;
  position: Position;
  projections?: PlayerProjections;
}

function processPlayer<T extends PlayerData>(player: T): T {
  return { ...player, lastUpdated: new Date() };
}

// ❌ Avoid
function processPlayer(player: any): any {
  player.lastUpdated = new Date();
  return player;
}
```

### Naming Conventions

- **Files**: kebab-case (`draft-manager.ts`)
- **Classes**: PascalCase (`DraftManager`)
- **Functions/Variables**: camelCase (`calculateValue`)
- **Constants**: SCREAMING_SNAKE_CASE (`MAX_PLAYERS`)
- **Types/Interfaces**: PascalCase (`PlayerData`)
- **Enums**: PascalCase with descriptive values

```typescript
// ✅ Good naming
export class RecommendationEngine {
  private readonly MAX_RECOMMENDATIONS = 10;

  public generateRecommendations(
    draftState: DraftState
  ): PlayerRecommendation[] {
    // Implementation
  }
}

enum Position {
  QUARTERBACK = 'QB',
  RUNNING_BACK = 'RB',
  WIDE_RECEIVER = 'WR',
}
```

### Error Handling

- **Custom Error Classes**: Create specific error types
- **Error Context**: Include relevant context in error messages
- **Graceful Degradation**: Continue operation when possible
- **User-Friendly Messages**: Provide actionable error messages

```typescript
// ✅ Good error handling
export class DataLoadError extends Error {
  constructor(
    public readonly source: string,
    public readonly originalError: Error
  ) {
    super(`Failed to load data from ${source}: ${originalError.message}`);
    this.name = 'DataLoadError';
  }
}

try {
  const players = await this.loadPlayers();
} catch (error) {
  if (error instanceof DataLoadError) {
    console.warn(`Data loading failed, using cached data: ${error.message}`);
    return this.getCachedPlayers();
  }
  throw error;
}
```

### Function Design

- **Pure Functions**: Prefer pure functions for calculations
- **Single Responsibility**: Each function should do one thing well
- **Immutability**: Don't mutate input parameters
- **Return Types**: Always specify return types

```typescript
// ✅ Good function design
export function calculateVORP(
  player: Player,
  replacementLevel: number,
  scoringSystem: ScoringSystem
): number {
  const playerPoints = calculateFantasyPoints(player, scoringSystem);
  return Math.max(0, playerPoints - replacementLevel);
}

// ❌ Avoid
function calculate(p: any, r: any): any {
  p.vorp = p.points - r;
  return p;
}
```

## Testing Guidelines

### Test Structure

Use the AAA pattern (Arrange, Act, Assert):

```typescript
describe('RecommendationEngine', () => {
  describe('generateRecommendations', () => {
    it('should return top players sorted by score', () => {
      // Arrange
      const engine = new RecommendationEngine();
      const draftState = createMockDraftState();

      // Act
      const recommendations = engine.generateRecommendations(draftState, 5);

      // Assert
      expect(recommendations).toHaveLength(5);
      expect(recommendations[0].score).toBeGreaterThan(
        recommendations[1].score
      );
    });
  });
});
```

### Test Categories

1. **Unit Tests**: Test individual functions and classes
2. **Integration Tests**: Test service interactions
3. **End-to-End Tests**: Test complete CLI workflows

### Mocking Guidelines

- **Mock External Dependencies**: APIs, database, file system
- **Use Jest Mocks**: Leverage Jest's mocking capabilities
- **Mock at Boundaries**: Mock at service boundaries, not internal functions

```typescript
// ✅ Good mocking
jest.mock('../api/sleeper-client');
const mockSleeperClient = SleeperApiClient as jest.MockedClass<
  typeof SleeperApiClient
>;

beforeEach(() => {
  mockSleeperClient.mockClear();
});

it('should handle API failures gracefully', async () => {
  mockSleeperClient.prototype.getAllPlayers.mockRejectedValue(
    new Error('Network error')
  );

  const result = await dataLoader.loadAllData();

  expect(result.success).toBe(false);
  expect(result.errors).toContain('Network error');
});
```

## Database Development

### Schema Changes

1. **Create Migration**: Add SQL changes to `schema.sql`
2. **Update Types**: Modify TypeScript interfaces
3. **Test Migration**: Ensure backward compatibility
4. **Document Changes**: Update schema documentation

### Database Testing

- **Use In-Memory Database**: For fast test execution
- **Test Migrations**: Verify schema changes work correctly
- **Test Constraints**: Ensure data integrity rules

```typescript
describe('Database Schema', () => {
  let db: Database;

  beforeEach(() => {
    db = new Database(':memory:');
    db.exec(readFileSync('src/database/schema.sql', 'utf8'));
  });

  afterEach(() => {
    db.close();
  });

  it('should enforce foreign key constraints', () => {
    expect(() => {
      db.prepare('INSERT INTO draft_picks (player_id) VALUES (?)').run(
        'invalid-id'
      );
    }).toThrow();
  });
});
```

## API Development

### Adding New API Clients

1. **Create Client Class**: Implement consistent interface
2. **Add Error Handling**: Handle network and API errors
3. **Add Rate Limiting**: Respect API limits
4. **Add Tests**: Mock API responses for testing

```typescript
export class NewApiClient {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: 'https://api.example.com',
      timeout: 30000,
      headers: {
        'User-Agent': 'fantasy-football-draft-helper/1.0.0',
      },
    });
  }

  public async getPlayers(): Promise<Player[]> {
    try {
      const response = await this.client.get('/players');
      return this.mapResponseToPlayers(response.data);
    } catch (error) {
      throw new ApiError('Failed to fetch players', error);
    }
  }
}
```

## CLI Development

### Adding New Commands

1. **Define Command**: Add to CLI structure
2. **Add Validation**: Validate arguments and options
3. **Implement Handler**: Create command logic
4. **Add Help Text**: Provide usage information
5. **Add Tests**: Test command behavior

```typescript
program
  .command('new-command <required-arg>')
  .description('Description of what this command does')
  .option('-o, --option <value>', 'Optional parameter')
  .action(async (requiredArg: string, options: { option?: string }) => {
    try {
      // Validate inputs
      if (!requiredArg) {
        throw new Error('Required argument is missing');
      }

      // Execute command logic
      const result = await executeNewCommand(requiredArg, options);

      // Display results
      console.log('✅ Command completed successfully');
      console.log(result);
    } catch (error) {
      console.error('❌ Command failed:', error.message);
      process.exit(1);
    }
  });
```

## Performance Guidelines

### Optimization Strategies

1. **Database Indexing**: Add indexes for common queries
2. **Caching**: Cache expensive calculations
3. **Lazy Loading**: Load data only when needed
4. **Batch Operations**: Process multiple items together

### Memory Management

- **Avoid Memory Leaks**: Clean up event listeners and timers
- **Use Streams**: For large data processing
- **Monitor Memory Usage**: Profile memory consumption

```typescript
// ✅ Good memory management
export class DataProcessor {
  private cache = new Map<string, Player>();

  public processPlayers(players: Player[]): ProcessedPlayer[] {
    return players.map(player => {
      const cached = this.cache.get(player.id);
      if (cached) {
        return this.transformPlayer(cached);
      }

      const processed = this.expensiveProcessing(player);
      this.cache.set(player.id, processed);
      return this.transformPlayer(processed);
    });
  }

  public clearCache(): void {
    this.cache.clear();
  }
}
```

## Documentation Standards

### Code Documentation

- **JSDoc Comments**: Document all public APIs
- **Type Annotations**: Use descriptive type names
- **README Updates**: Keep README current with changes
- **Architecture Docs**: Update architecture documentation

````typescript
/**
 * Calculates the Value Over Replacement Player (VORP) for a given player.
 *
 * VORP represents how much more valuable a player is compared to a
 * replacement-level player at the same position.
 *
 * @param player - The player to calculate VORP for
 * @param draftState - Current draft state for context
 * @param leagueSettings - League scoring and roster settings
 * @returns The VORP value, with higher values indicating more valuable players
 *
 * @example
 * ```typescript
 * const vorp = calculateVORP(player, draftState, leagueSettings);
 * console.log(`${player.name} has a VORP of ${vorp.toFixed(1)}`);
 * ```
 */
export function calculateVORP(
  player: Player,
  draftState: DraftState,
  leagueSettings: LeagueSettings
): number {
  // Implementation
}
````

## Debugging

### Debug Configuration

Set up debugging in VS Code with `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug CLI",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/src/cli.ts",
      "args": ["data", "load"],
      "runtimeArgs": ["--loader", "ts-node/esm"],
      "env": {
        "NODE_ENV": "development",
        "DEBUG": "ff-draft:*"
      },
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

### Logging

Use structured logging for debugging:

```typescript
import debug from 'debug';

const log = debug('ff-draft:recommendation-engine');

export class RecommendationEngine {
  public generateRecommendations(
    draftState: DraftState
  ): PlayerRecommendation[] {
    log(
      'Generating recommendations for %d available players',
      draftState.availablePlayers.length
    );

    const recommendations = this.calculateRecommendations(draftState);

    log('Generated %d recommendations', recommendations.length);
    return recommendations;
  }
}
```

## Release Process

### Version Management

1. **Update Version**: Use semantic versioning
2. **Update Changelog**: Document all changes
3. **Create Release Branch**: `release/v1.2.0`
4. **Final Testing**: Run full test suite
5. **Create Git Tag**: Tag the release
6. **Publish Package**: Publish to npm

```bash
# Release workflow
npm version patch  # or minor/major
npm run build
npm test
git push origin main --tags
npm publish
```

### Changelog Format

Follow [Keep a Changelog](https://keepachangelog.com/) format:

```markdown
## [1.2.0] - 2024-08-06

### Added

- New recommendation algorithm with improved accuracy
- Watch list functionality for tracking target players

### Changed

- Improved CLI output formatting
- Updated database schema for better performance

### Fixed

- Fixed budget calculation bug in auction drafts
- Resolved player name matching issues

### Deprecated

- Old recommendation API (will be removed in v2.0.0)
```

## Contributing Guidelines

### Pull Request Process

1. **Fork the Repository**: Create your own fork
2. **Create Feature Branch**: Use descriptive branch names
3. **Make Changes**: Follow code standards and add tests
4. **Update Documentation**: Keep docs current
5. **Submit PR**: Provide clear description of changes

### PR Template

```markdown
## Description

Brief description of changes made.

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing

- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed

## Checklist

- [ ] Code follows project style guidelines
- [ ] Self-review completed
- [ ] Documentation updated
- [ ] Tests pass locally
```

### Code Review Guidelines

**For Reviewers**:

- Check code quality and standards
- Verify test coverage
- Test functionality manually
- Provide constructive feedback

**For Contributors**:

- Respond to feedback promptly
- Make requested changes
- Keep PR scope focused
- Update based on review comments

This development guide ensures consistent, high-quality contributions to the Fantasy Football Draft Helper project.
