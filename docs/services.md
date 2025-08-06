# Services

The Fantasy Football Draft Helper uses a service-oriented architecture to separate concerns and provide clean interfaces for core functionality. This document covers all the services and their responsibilities.

## Overview

The services layer contains the core business logic of the application:

- **DataLoaderService**: Manages data loading from external APIs
- **DraftManager**: Handles draft state and roster management
- **RecommendationEngine**: Generates player recommendations
- **ValueCalculator**: Calculates player values and analytics
- **DataValidator**: Validates and cleans data

## DataLoaderService

**File**: `src/services/data-loader.ts`

Responsible for loading and enriching player data from external APIs.

### Key Features

- **Multi-source Loading**: Combines data from Sleeper and ESPN APIs
- **Data Enrichment**: Merges projections, auction values, and ADP data
- **Validation**: Filters out invalid or incomplete player data
- **Metadata Tracking**: Monitors data freshness and loading status
- **Error Handling**: Graceful degradation when APIs fail

### Core Methods

#### `loadAllData(options: DataLoadOptions): Promise<DataLoadResult>`

Main method for loading all player data.

```typescript
const result = await dataLoader.loadAllData({
  includeSleeper: true,
  includeEspn: true,
  season: 2024,
  forceRefresh: false,
});
```

**Process**:

1. Check if refresh is needed (6-hour threshold)
2. Load base player data from Sleeper API
3. Fetch projections from Sleeper
4. Enrich with ESPN auction values and ADP
5. Validate all player data
6. Save to local database
7. Update metadata tracking

**Returns**: `DataLoadResult` with success status, player count, errors, and duration.

#### `refreshPlayerData(playerId: string): Promise<Player | null>`

Updates a single player's data from the API.

```typescript
const updatedPlayer = await dataLoader.refreshPlayerData('player_123');
```

#### `getDataLoadStatus(): Promise<DataLoadStatus>`

Returns current data loading status and freshness.

```typescript
const status = await dataLoader.getDataLoadStatus();
console.log(`Last refresh: ${status.lastRefresh}`);
console.log(`Needs refresh: ${status.needsRefresh}`);
```

### Data Processing Pipeline

1. **API Fetching**: Retrieve raw data from external sources
2. **Data Mapping**: Convert API formats to internal data structures
3. **Enrichment**: Combine data from multiple sources
4. **Validation**: Filter invalid or incomplete records
5. **Storage**: Save to SQLite database
6. **Metadata Update**: Track loading status and timestamps

### Configuration Options

```typescript
interface DataLoadOptions {
  includeSleeper?: boolean; // Load from Sleeper API (default: true)
  includeEspn?: boolean; // Load from ESPN API (default: true)
  season?: number; // Target season (default: current year)
  forceRefresh?: boolean; // Force reload even if data is fresh
}
```

## DraftManager

**File**: `src/services/draft-manager.ts`

Manages draft sessions, roster construction, and team state.

### Key Features

- **Draft Initialization**: Set up new draft sessions with league settings
- **Player Drafting**: Record picks and update team rosters
- **Budget Management**: Track spending and project remaining budget
- **Roster Analysis**: Identify position needs and roster gaps
- **Watch Lists**: Manage player watch lists
- **Export Functionality**: Generate draft summaries and results

### Core Methods

#### `initializeDraft(leagueSettings, allPlayers, teamName): DraftState`

Creates a new draft session.

```typescript
const draftState = draftManager.initializeDraft(
  leagueSettings,
  allPlayers,
  'My Team'
);
```

**Creates**:

- Empty roster based on league requirements
- Budget tracking (for auction drafts)
- Position scarcity analysis
- Initial recommendations

#### `draftPlayer(draftState, player, cost, isMyPick): DraftState`

Records a draft pick and updates state.

```typescript
const updatedState = draftManager.draftPlayer(
  currentState,
  selectedPlayer,
  45, // cost
  true // my pick
);
```

**Updates**:

- Removes player from available pool
- Adds to appropriate roster slot
- Updates budget and spending
- Recalculates recommendations
- Updates position scarcity

#### `getBudgetStatus(team): BudgetStatus`

Analyzes current budget situation.

```typescript
const budgetStatus = draftManager.getBudgetStatus(myTeam);
// Returns: { status: 'healthy' | 'warning' | 'critical', message, remainingSlots, averagePerSlot }
```

#### `getRosterNeeds(team, leagueSettings): RosterNeed[]`

Identifies position needs and priorities.

```typescript
const needs = draftManager.getRosterNeeds(myTeam, leagueSettings);
// Returns array of { position, needed, priority }
```

### Roster Management

The DraftManager handles complex roster slot assignment:

1. **Exact Position Match**: Try to fill specific position slots first
2. **FLEX Eligibility**: Place RB/WR/TE in FLEX slots if needed
3. **SUPERFLEX Support**: QB can go in SUPERFLEX positions
4. **Bench Assignment**: Use bench slots as fallback

### Budget Tracking

For auction drafts, the service provides:

- **Real-time Budget**: Track spending and remaining budget
- **Projections**: Estimate spending based on remaining slots
- **Warnings**: Alert when budget is running low
- **Efficiency**: Calculate cost per remaining slot

## RecommendationEngine

**File**: `src/services/recommendation-engine.ts`

Generates intelligent player recommendations based on multiple factors.

### Recommendation Algorithm

The engine uses a weighted scoring system:

```typescript
interface RecommendationConfig {
  weights: {
    value: 0.35; // Player value and efficiency
    need: 0.3; // Roster need and position gaps
    scarcity: 0.25; // Position scarcity and tier analysis
    risk: 0.1; // Risk penalty (subtracted)
  };
}
```

### Core Methods

#### `generateRecommendations(draftState, maxResults): PlayerRecommendation[]`

Main recommendation method.

```typescript
const recommendations = engine.generateRecommendations(draftState, 10);
```

**Returns**: Array of `PlayerRecommendation` objects with:

- Player information
- Overall recommendation score
- Detailed reasoning
- Value analysis
- Risk assessment
- Alternative players

#### `calculateRecommendationScore(player, draftState): RecommendationScore`

Calculates detailed scoring breakdown.

```typescript
const score = engine.calculateRecommendationScore(player, draftState);
// Returns: { total, components: { value, need, scarcity, risk } }
```

### Scoring Components

#### Value Score (35% weight)

- **VORP (Value Over Replacement Player)**: Compares to replacement-level players
- **Price Efficiency**: Cost relative to projected production
- **Tier Analysis**: Position within value tiers

#### Need Score (30% weight)

- **Position Need**: Missing starters vs bench depth
- **Roster Gaps**: Critical vs optional positions
- **FLEX Flexibility**: Multi-position eligibility bonus

#### Scarcity Score (25% weight)

- **Position Scarcity**: Remaining quality options at position
- **Tier Dropoffs**: Last player in tier gets bonus
- **Draft Timing**: Earlier picks get scarcity bonus

#### Risk Penalty (10% weight)

- **Injury Risk**: Current injury status and history
- **Consistency Risk**: Performance variance
- **Situation Risk**: Rookie status, team changes

### Reasoning Generation

The engine provides human-readable explanations:

```typescript
interface RecommendationReason {
  type: 'VALUE' | 'NEED' | 'SCARCITY' | 'SAFETY';
  description: string;
  impact: number;
}
```

**Example Reasons**:

- "Excellent value at $42 (85% efficiency)"
- "Fills critical roster need at RB"
- "Last player in tier with 12.3 point dropoff"
- "Higher risk due to injury status"

## ValueCalculator

**File**: `src/services/value-calculator.ts`

Provides advanced analytics and value calculations.

### Key Calculations

#### Value Over Replacement Player (VORP)

Compares player to replacement-level options at the same position.

#### Price Efficiency

Measures projected points per dollar spent.

#### Position Scarcity

Analyzes remaining quality options at each position.

#### Tier Analysis

Groups players into value tiers and identifies dropoff points.

### Methods

#### `calculateValueAnalysis(player, draftState, leagueSettings): ValueAnalysis`

Comprehensive value breakdown including VORP, efficiency, and tier position.

#### `calculatePositionScarcity(position, draftState, leagueSettings): PositionScarcity`

Analyzes scarcity and remaining options at a position.

#### `calculateTierAnalysis(player, draftState): TierAnalysis`

Determines player's tier and dropoff to next tier.

## DataValidator

**File**: `src/services/data-validator.ts`

Ensures data quality and consistency.

### Validation Rules

- **Required Fields**: Name, position, team must be present
- **Data Types**: Numeric fields must be valid numbers
- **Ranges**: ADP, projections within reasonable bounds
- **Consistency**: Cross-field validation (e.g., games played ≤ 17)

### Methods

#### `validatePlayer(player): ValidationResult`

Validates a single player record.

#### `validatePlayerSet(players): ValidationSummary`

Validates an entire set of players and provides summary.

## Service Integration

### Dependency Injection

Services use dependency injection for testability:

```typescript
export class DraftManager {
  constructor(
    private valueCalculator: ValueCalculator,
    private recommendationEngine: RecommendationEngine
  ) {}
}
```

### Service Communication

Services communicate through well-defined interfaces:

```typescript
// DraftManager uses RecommendationEngine
const recommendations =
  this.recommendationEngine.generateRecommendations(draftState);

// RecommendationEngine uses ValueCalculator
const valueAnalysis = this.valueCalculator.calculateValueAnalysis(
  player,
  draftState
);
```

### Error Handling

All services implement consistent error handling:

- **Graceful Degradation**: Continue operation when possible
- **Error Logging**: Detailed error messages for debugging
- **Fallback Values**: Default values when calculations fail
- **Validation**: Input validation to prevent errors

## Configuration

Services accept configuration objects for customization:

```typescript
// Recommendation engine weights
const engine = new RecommendationEngine({
  weights: {
    value: 0.4, // Increase value importance
    need: 0.3,
    scarcity: 0.2,
    risk: 0.1,
  },
});

// Draft manager settings
const manager = new DraftManager({
  autoSave: true,
  maxWatchListSize: 25,
  budgetWarningThreshold: 0.15,
});
```

## Testing

Services are designed for testability:

- **Pure Functions**: Most calculations are pure functions
- **Dependency Injection**: Easy to mock dependencies
- **Interface-based**: Services depend on interfaces, not implementations
- **Isolated Logic**: Business logic separated from I/O operations

## Performance Considerations

- **Caching**: Expensive calculations are cached when possible
- **Batch Operations**: Process multiple items efficiently
- **Lazy Loading**: Load data only when needed
- **Memory Management**: Clean up resources after use

## Future Enhancements

Planned service improvements:

- **Machine Learning**: ML-based recommendation scoring
- **Real-time Updates**: Live injury and news integration
- **Advanced Analytics**: More sophisticated value calculations
- **Custom Strategies**: User-defined drafting strategies
- **Trade Analysis**: Mid-draft trade evaluation
