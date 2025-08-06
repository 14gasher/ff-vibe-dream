# API Clients

The Fantasy Football Draft Helper integrates with external APIs to fetch player data, projections, and other fantasy-relevant information. This document covers the available API clients and their functionality.

## Overview

The application supports two primary data sources:

- **Sleeper API**: Primary data source for player information and projections
- **ESPN API**: Secondary source for auction values and ownership data

## Sleeper API Client

**File**: `src/api/sleeper-client.ts`

The Sleeper API client provides comprehensive player data and is the primary data source for the application.

### Features

- **Player Data**: Complete NFL player roster with positions, teams, and metadata
- **Projections**: Season-long statistical projections for all players
- **Trending Players**: Real-time trending add/drop data
- **Injury Status**: Current injury status for all players

### Key Methods

#### `getAllPlayers(): Promise<Player[]>`

Fetches all NFL players from the Sleeper API and maps them to the internal Player type.

```typescript
const client = new SleeperApiClient();
const players = await client.getAllPlayers();
```

**Returns**: Array of Player objects with:

- Basic info (name, position, team, bye week)
- Experience and rookie status
- Injury status
- Search rankings (used for ADP)

#### `getPlayerProjections(season?: number): Promise<Map<string, PlayerProjections>>`

Retrieves season projections for all players.

```typescript
const projections = await client.getPlayerProjections(2024);
```

**Returns**: Map of player ID to projections including:

- Passing stats (yards, TDs, interceptions)
- Rushing stats (yards, TDs)
- Receiving stats (receptions, yards, TDs)
- Fantasy points projections

#### `getTrendingPlayers(type, lookback_hours, limit): Promise<string[]>`

Gets trending players based on add/drop activity.

```typescript
const trending = await client.getTrendingPlayers('add', 24, 25);
```

**Parameters**:

- `type`: 'add' or 'drop'
- `lookback_hours`: Time window for trending data
- `limit`: Maximum number of players to return

### Data Mapping

The client handles mapping between Sleeper's data format and the internal data structures:

- **Positions**: Maps Sleeper positions (QB, RB, WR, TE, K, DEF) to internal Position enum
- **Injury Status**: Maps Sleeper injury strings to InjuryStatus enum
- **Player Validation**: Filters out inactive players and invalid data

### Error Handling

- Network timeouts (30 second timeout)
- Invalid player data filtering
- Graceful degradation for missing projections

## ESPN API Client

**File**: `src/api/espn-client.ts`

The ESPN API client provides supplementary data, particularly useful for auction values and ownership information.

### Features

- **Auction Values**: Average auction values from ESPN leagues
- **Average Draft Position**: ADP data from ESPN drafts
- **Ownership Data**: Roster percentage and trending information
- **Team Information**: NFL team data and bye weeks

### Key Methods

#### `getPlayerData(season?: number): Promise<EspnPlayerData[]>`

Fetches comprehensive player data from ESPN.

```typescript
const client = new EspnApiClient();
const players = await client.getPlayerData(2024);
```

#### `getAuctionValues(season?: number): Promise<Map<number, number>>`

Retrieves auction values for all players.

```typescript
const auctionValues = await client.getAuctionValues();
```

**Returns**: Map of ESPN player ID to average auction value

#### `getAverageDraftPositions(season?: number): Promise<Map<number, number>>`

Gets ADP data from ESPN leagues.

```typescript
const adp = await client.getAverageDraftPositions();
```

#### `getOwnershipData(season?: number)`

Fetches ownership percentages and trending data.

```typescript
const ownership = await client.getOwnershipData();
```

**Returns**: Map with ownership percentage and change data

### Data Mapping Utilities

#### Position Mapping

```typescript
mapEspnPositionToPosition(espnPositionId: number): string | null
```

Maps ESPN position IDs to standard position strings:

- 1 → QB
- 2 → RB
- 3 → WR
- 4 → TE
- 5 → K
- 16 → DST

#### Team Mapping

```typescript
mapEspnTeamIdToAbbreviation(espnTeamId: number): string
```

Maps ESPN team IDs to standard team abbreviations.

## Usage in Data Loading

Both clients are used by the `DataLoaderService` to populate the local database:

```typescript
// In DataLoaderService
const sleeperClient = new SleeperApiClient();
const espnClient = new EspnApiClient();

// Load base player data from Sleeper
const players = await sleeperClient.getAllPlayers();

// Enrich with ESPN auction values
const auctionValues = await espnClient.getAuctionValues();

// Combine and store in database
```

## Configuration

### Timeouts

Both clients use a 30-second timeout for API requests to handle network issues gracefully.

### User Agent

All requests include a proper User-Agent header: `fantasy-football-draft-helper/1.0.0`

### Rate Limiting

The clients don't implement explicit rate limiting, but the APIs themselves may have limits. The application loads data infrequently (typically once per draft session) to minimize API usage.

## Error Handling

### Network Errors

- Connection timeouts
- DNS resolution failures
- HTTP error responses

### Data Validation

- Invalid player data filtering
- Missing required fields handling
- Type conversion errors

### Graceful Degradation

- If one API fails, the other can still provide data
- Missing projections don't prevent player loading
- Default values for missing optional data

## Best Practices

1. **Load data early**: Run data loading well before draft time
2. **Cache locally**: All data is stored in SQLite for offline use
3. **Validate responses**: Always check for required fields
4. **Handle failures gracefully**: Don't let API failures break the draft experience
5. **Respect rate limits**: Don't make excessive API calls

## Future Enhancements

- **FantasyPros Integration**: Additional consensus rankings
- **Yahoo API**: Support for Yahoo fantasy data
- **Real-time Updates**: Live injury and news updates during drafts
- **Historical Data**: Multi-season performance tracking
