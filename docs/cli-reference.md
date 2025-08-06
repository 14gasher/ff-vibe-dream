# CLI Reference

Complete command reference for the Fantasy Football Draft Helper CLI tool.

## Global Options

All commands support these global options:

- `--help, -h`: Show help information
- `--version, -V`: Show version number

## Installation

```bash
# Global installation (recommended)
npm install -g fantasy-football-draft-helper

# Local installation
npm install fantasy-football-draft-helper
npx ff-draft --help
```

## Command Structure

```
ff-draft <command> [subcommand] [options] [arguments]
```

## Data Management Commands

### `ff-draft data`

Manage pre-draft data loading and validation.

#### `ff-draft data load [options]`

Load player data from external sources.

**Options:**

- `-s, --source <source>`: Data source (`sleeper`, `espn`, `all`) [default: `sleeper`]
- `-f, --force`: Force reload even if data exists

**Examples:**

```bash
# Load from Sleeper (default)
ff-draft data load

# Load from ESPN only
ff-draft data load --source espn

# Load from all sources
ff-draft data load --source all

# Force refresh existing data
ff-draft data load --force
```

**Output:**

```
Loading player data from sleeper...
Loaded 2,847 players from Sleeper
Enriching with ESPN data...
Enriched players with ESPN data
Saving players to database...
✅ Successfully saved 2,847 players to database
```

#### `ff-draft data validate`

Validate loaded player data and show status.

**Examples:**

```bash
ff-draft data validate
```

**Output:**

```
📊 Data Status Report:
Last refresh: 2024-08-06T10:30:00.000Z
Needs refresh: No
✅ Data check complete
```

## Draft Management Commands

### `ff-draft draft`

Start or manage a draft session.

#### `ff-draft draft start`

Start a new draft session with interactive setup.

**Examples:**

```bash
ff-draft draft start
```

**Interactive Prompts:**

1. League name (default: "My League")
2. Draft format (Auction or Snake)
3. Number of teams (8-20, default: 12)
4. Auction budget (if auction format, default: 200)

**Output:**

```
🏈 Starting new draft session...

✅ Draft session started!
League: My League
Format: auction
Budget: $200
Teams: 12
Players loaded: 2,847

🎯 Top Recommendations:
────────────────────────────────────────────────────────────────────────────────
1. Christian McCaffrey (RB) - $65
   Score: 89.2 | VORP: 45.3 | Excellent value, fills critical need

2. Cooper Kupp (WR) - $58
   Score: 87.1 | VORP: 42.1 | Top tier WR, position scarcity
```

#### `ff-draft draft pick <player> [cost]`

Record a draft pick.

**Arguments:**

- `<player>`: Player name (partial matching supported)
- `[cost]`: Draft cost (optional, uses consensus value if not provided)

**Examples:**

```bash
# Draft at consensus value
ff-draft draft pick "Christian McCaffrey"

# Draft at specific cost
ff-draft draft pick "Christian McCaffrey" 65

# Partial name matching
ff-draft draft pick "CMC" 65
```

**Output:**

```
Draft Christian McCaffrey (RB) for $65? (Y/n) y
✅ Drafted Christian McCaffrey for $65
Budget remaining: $135

🎯 Top Recommendations:
[Updated recommendations...]
```

## Recommendation Commands

### `ff-draft recommend [options]`

Get player recommendations for current draft state.

**Options:**

- `-n, --number <count>`: Number of recommendations to show [default: 10]

**Examples:**

```bash
# Get top 10 recommendations
ff-draft recommend

# Get top 5 recommendations
ff-draft recommend --number 5
```

**Output:**

```
🎯 Top Recommendations:
────────────────────────────────────────────────────────────────────────────────
1. Cooper Kupp (WR) - $58
   Score: 87.1 | VORP: 42.1 | Top tier WR, position scarcity

2. Derrick Henry (RB) - $45
   Score: 84.3 | VORP: 38.7 | Excellent value, fills RB need

3. Travis Kelce (TE) - $52
   Score: 82.9 | VORP: 41.2 | Elite TE, huge positional advantage
```

## Status Commands

### `ff-draft status`

Show current draft status and team information.

**Examples:**

```bash
ff-draft status
```

**Output:**

```
📊 Draft Status:
──────────────────────────────────────────────────
Pick: 25
Budget: $135/$200 (Budget running low - $15 average per remaining slot)
Players drafted: 4

🎯 Roster Needs:
  🔴 RB: 1 needed
  🟡 WR: 1 needed
  🟢 TE: 1 needed

👥 Current Roster:
  QB: Josh Allen ($45)
  RB: Christian McCaffrey ($65)
  WR: Cooper Kupp ($58)
  FLEX: (empty)
```

## Watch List Commands

### `ff-draft watch <action> [player]`

Manage your watch list of target players.

**Actions:**

- `add <player>`: Add player to watch list
- `remove <player>`: Remove player from watch list
- `list`: Show current watch list

**Examples:**

```bash
# Add player to watch list
ff-draft watch add "Josh Allen"

# Remove player from watch list
ff-draft watch remove "Josh Allen"

# View watch list
ff-draft watch list
```

**Output:**

```bash
# Add
✅ Added Josh Allen to watch list

# Remove
✅ Removed Josh Allen from watch list

# List
📋 Watch List:
  1. Josh Allen (QB) - $45
  2. Derrick Henry (RB) - $42
  3. Travis Kelce (TE) - $52
```

## Export Commands

### `ff-draft export [options]`

Export draft results and analysis.

**Options:**

- `-f, --format <format>`: Export format (`json`, `csv`) [default: `json`]

**Examples:**

```bash
# Export as JSON
ff-draft export

# Export as CSV (coming soon)
ff-draft export --format csv
```

**JSON Output:**

```json
{
  "summary": {
    "totalSpent": 200,
    "playersSelected": 16,
    "averageCost": 12.5,
    "positionBreakdown": {
      "QB": 1,
      "RB": 4,
      "WR": 4,
      "TE": 2,
      "K": 1,
      "DST": 1
    }
  },
  "roster": [
    {
      "player": { "name": "Josh Allen", "position": "QB" },
      "cost": 45,
      "position": "QB",
      "value": 12.3
    }
  ],
  "draftHistory": [...]
}
```

## Error Handling

### Common Errors

#### No Active Draft Session

```
❌ No active draft session. Run "ff-draft draft start" first.
```

**Solution**: Start a new draft session with `ff-draft draft start`.

#### No Player Data

```
❌ No player data found. Run "ff-draft data load" first.
```

**Solution**: Load player data with `ff-draft data load`.

#### Player Not Found

```
❌ Player "John Doe" not found or already drafted.
```

**Solution**: Check spelling or use partial name matching. Use `ff-draft recommend` to see available players.

#### Budget Exceeded

```
❌ Insufficient budget. Player costs $45 but only $30 remaining.
```

**Solution**: Choose a less expensive player or check budget with `ff-draft status`.

### Debug Mode

For troubleshooting, you can run commands with additional logging:

```bash
DEBUG=ff-draft:* ff-draft data load
```

## Configuration

### Environment Variables

- `FF_DRAFT_DB_PATH`: Custom database file path
- `FF_DRAFT_DATA_DIR`: Custom data directory
- `DEBUG`: Enable debug logging

### Config File

Create `~/.ff-draft/config.json` for persistent settings:

```json
{
  "defaultLeague": {
    "name": "My League",
    "format": "auction",
    "teamCount": 12,
    "budget": 200
  },
  "recommendations": {
    "weights": {
      "value": 0.35,
      "need": 0.3,
      "scarcity": 0.25,
      "risk": 0.1
    }
  }
}
```

## Tips and Best Practices

### Pre-Draft Preparation

1. Load data early: `ff-draft data load`
2. Validate data: `ff-draft data validate`
3. Test the CLI with a practice session

### During the Draft

1. Start session: `ff-draft draft start`
2. Get recommendations: `ff-draft recommend`
3. Record picks: `ff-draft draft pick "Player Name"`
4. Check status: `ff-draft status`
5. Manage watch list: `ff-draft watch add "Target Player"`

### Post-Draft

1. Export results: `ff-draft export`
2. Review team composition and value

### Command Shortcuts

You can use partial command names:

```bash
ff-draft d l        # ff-draft data load
ff-draft d s        # ff-draft draft start
ff-draft r          # ff-draft recommend
ff-draft s          # ff-draft status
```

### Batch Operations

Record multiple picks quickly:

```bash
ff-draft draft pick "Player 1" 45
ff-draft draft pick "Player 2" 38
ff-draft draft pick "Player 3" 32
```

## Integration

### Shell Completion

Enable tab completion for bash/zsh:

```bash
# Add to ~/.bashrc or ~/.zshrc
eval "$(ff-draft completion)"
```

### Scripting

Use in shell scripts:

```bash
#!/bin/bash
ff-draft data load --force
ff-draft draft start --preset my-league
ff-draft export --format json > draft-results.json
```

## Version History

- **v1.0.0**: Initial release with core functionality
- **v1.1.0**: Added watch list management
- **v1.2.0**: Enhanced recommendation engine
- **v1.3.0**: Export functionality and improved CLI

For the latest updates, see the [CHANGELOG.md](../CHANGELOG.md).
