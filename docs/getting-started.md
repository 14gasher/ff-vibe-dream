# Getting Started

This guide will help you get up and running with the Fantasy Football Draft Helper.

## Prerequisites

- Node.js 18 or higher
- npm or pnpm package manager

## Installation

### Global Installation (Recommended)

```bash
npm install -g fantasy-football-draft-helper
```

After installation, the `ff-draft` command will be available globally.

### Local Development

```bash
git clone <repository-url>
cd fantasy-football-draft-helper
npm install
npm run build
```

## Quick Start

### 1. Load Player Data

Before starting a draft, you need to load player data from external sources:

```bash
# Load from Sleeper (default)
ff-draft data load

# Load from ESPN
ff-draft data load --source espn

# Force refresh existing data
ff-draft data load --force
```

### 2. Validate Data

Check that your data loaded successfully:

```bash
ff-draft data validate
```

### 3. Start a Draft

Initialize a new draft session:

```bash
ff-draft draft start
```

You'll be prompted to configure:

- League name
- Draft format (Snake or Auction)
- Number of teams
- Budget (for auction drafts)

### 4. Get Recommendations

During the draft, get player recommendations:

```bash
# Get top 10 recommendations
ff-draft recommend

# Get top 5 recommendations
ff-draft recommend --number 5
```

### 5. Record Picks

Record draft picks as they happen:

```bash
# Draft a player at consensus value
ff-draft draft pick "Christian McCaffrey"

# Draft a player at specific cost (auction)
ff-draft draft pick "Christian McCaffrey" 65
```

### 6. Check Status

View your current draft status:

```bash
ff-draft status
```

### 7. Manage Watch List

Keep track of players you're interested in:

```bash
# Add player to watch list
ff-draft watch add "Josh Allen"

# Remove player from watch list
ff-draft watch remove "Josh Allen"

# View watch list
ff-draft watch list
```

### 8. Export Results

Export your draft results when complete:

```bash
# Export as JSON
ff-draft export

# Export as CSV (coming soon)
ff-draft export --format csv
```

## Common Workflows

### Pre-Draft Preparation

1. Load player data: `ff-draft data load`
2. Validate data: `ff-draft data validate`
3. Review available players and create watch lists

### During the Draft

1. Start draft session: `ff-draft draft start`
2. Get recommendations: `ff-draft recommend`
3. Record picks: `ff-draft draft pick "Player Name"`
4. Check status: `ff-draft status`
5. Repeat steps 2-4 throughout the draft

### Post-Draft

1. Export results: `ff-draft export`
2. Review team composition and value

## Tips

- **Load data early**: Run `ff-draft data load` well before your draft starts
- **Use watch lists**: Add players you're targeting to your watch list
- **Check status regularly**: Use `ff-draft status` to track budget and roster needs
- **Trust the recommendations**: The algorithm considers value, scarcity, and team needs

## Troubleshooting

### No player data found

- Run `ff-draft data load` to load player data
- Check your internet connection during data loading

### Command not found

- Ensure you've installed the package globally: `npm install -g fantasy-football-draft-helper`
- Or use `npx ff-draft` if installed locally

### Data loading fails

- Check your internet connection
- Try loading from a different source: `ff-draft data load --source espn`
- Use `--force` flag to refresh existing data

For more detailed information, see the [CLI Reference](./cli-reference.md).
