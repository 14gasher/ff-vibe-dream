# Fantasy Football Draft Helper - CLI Usage Guide

## Quick Start

1. **Install dependencies and build**:

   ```bash
   npm install
   npm run build
   ```

2. **Load player data**:

   ```bash
   node dist/cli.js data load --source sleeper
   ```

3. **Start a draft session**:

   ```bash
   node dist/cli.js draft start
   ```

4. **Get recommendations**:

   ```bash
   node dist/cli.js recommend
   ```

5. **Draft a player**:
   ```bash
   node dist/cli.js draft pick "Josh Allen" 45
   ```

## Available Commands

### Data Management

- `data load [options]` - Load player data from external sources
  - `--source <source>` - Data source (sleeper, espn) [default: sleeper]
  - `--force` - Force reload even if data exists
- `data validate` - Check loaded player data status

### Draft Management

- `draft start` - Start a new draft session with interactive setup
- `draft pick <player> [cost]` - Record a draft pick
  - Example: `draft pick "Christian McCaffrey" 65`

### Recommendations

- `recommend [options]` - Get player recommendations
  - `--number <count>` - Number of recommendations [default: 10]

### Draft Status

- `status` - Show current draft status, budget, and roster needs

### Watch List

- `watch add <player>` - Add player to watch list
- `watch remove <player>` - Remove player from watch list
- `watch list` - Show current watch list

### Export

- `export [options]` - Export draft results
  - `--format <format>` - Export format (json, csv) [default: json]

## Example Draft Session

```bash
# 1. Load data
node dist/cli.js data load

# 2. Start draft (interactive setup)
node dist/cli.js draft start

# 3. Get recommendations
node dist/cli.js recommend

# 4. Add players to watch list
node dist/cli.js watch add "Tyreek Hill"
node dist/cli.js watch add "Travis Kelce"

# 5. Draft players
node dist/cli.js draft pick "Josh Allen" 42
node dist/cli.js draft pick "Christian McCaffrey" 65

# 6. Check status
node dist/cli.js status

# 7. Export results
node dist/cli.js export
```

## Features

### Value Calculation Engine

- **VORP (Value Over Replacement Player)** - Calculates player value relative to replacement level
- **Price Efficiency** - Compares projected value to consensus auction value
- **Position Scarcity** - Analyzes supply/demand at each position
- **Tier Analysis** - Identifies tier breaks and dropoffs

### Recommendation Engine

- **Multi-factor scoring** with configurable weights:
  - Value Score (35%) - VORP and price efficiency
  - Need Score (30%) - Roster needs and depth requirements
  - Scarcity Score (25%) - Position scarcity and tier dropoffs
  - Risk Penalty (10%) - Injury status and consistency factors
- **Detailed reasoning** for each recommendation
- **Alternative suggestions** for similar players

### Draft Management

- **Real-time budget tracking** with warnings and projections
- **Roster management** with position requirements and flex eligibility
- **Draft history** with complete pick logging
- **Watch list** management for target players

### Interactive CLI

- **Rich terminal UI** with formatted tables and colors
- **Interactive prompts** for league setup and confirmations
- **Real-time status updates** after each pick
- **Export capabilities** for draft results

## Configuration

The recommendation engine uses these default weights:

- Value: 35%
- Need: 30%
- Scarcity: 25%
- Risk: 10%

These can be customized by modifying the `RecommendationEngine` configuration in the code.

## Data Sources

- **Sleeper API** - Primary source for player data, projections, and ADP
- **ESPN API** - Supplementary data for auction values and additional metrics

## Database

Uses SQLite for local data storage with:

- Player data with projections and historical stats
- Draft session tracking
- Watch list management
- Data caching and validation
