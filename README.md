# Fantasy Football Draft Helper

An offline-first fantasy football draft helper with advanced recommendations, built with TypeScript and designed for single-user draft assistance.

## Features

- **Offline-First Design**: All functionality works without internet connection during drafts
- **Advanced Recommendations**: AI-powered player recommendations based on value, need, scarcity, and risk
- **Real-Time Analysis**: Live draft state tracking with position scarcity analysis
- **Multiple Draft Formats**: Support for snake, auction, and linear drafts
- **Data Pre-Loading**: Pre-draft data loading from multiple sources (Sleeper, ESPN)
- **CLI Interface**: Clean command-line interface optimized for draft-time use

## Installation

```bash
npm install -g fantasy-football-draft-helper
```

## Quick Start

1. **Load pre-draft data**:
   ```bash
   ff-draft data load
   ```

2. **Start a draft**:
   ```bash
   ff-draft draft start
   ```

3. **Get recommendations**:
   ```bash
   ff-draft recommend
   ```

4. **Check draft status**:
   ```bash
   ff-draft status
   ```

## Development

### Prerequisites

- Node.js 18+
- npm or pnpm

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd fantasy-football-draft-helper

# Install dependencies
npm install

# Run type checking
npm run typecheck

# Build the project
npm run build

# Run tests
npm test

# Start development mode
npm run dev
```

### Project Structure

```
src/
├── core/                    # Core business logic
│   ├── recommendation/      # Recommendation engine
│   ├── valuation/          # Player valuation
│   ├── analysis/           # Position/scarcity analysis
│   └── optimization/       # Budget optimization
├── data/                   # Data access layer
│   ├── preloader/         # Pre-draft data loading
│   ├── storage/           # SQLite database layer
│   └── models/            # Data models
├── ui/cli/                # CLI interface
│   ├── commands/          # CLI commands
│   ├── displays/          # Terminal UI components
│   └── prompts/           # Interactive prompts
├── types/                 # TypeScript type definitions
├── schemas/               # Zod validation schemas
└── utils/                 # Utility functions
```

### Scripts

- `npm run build` - Build the CLI application
- `npm run dev` - Run in development mode
- `npm run test` - Run tests
- `npm run typecheck` - Run TypeScript type checking
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier

## Architecture

This project uses an offline-first architecture with two main phases:

1. **Pre-Draft Phase**: Load and cache player data from external APIs
2. **Draft Phase**: Operate entirely offline using cached data

### Tech Stack

- **Language**: TypeScript with strict mode
- **Runtime**: Node.js 18+
- **CLI Framework**: Commander.js
- **Database**: SQLite (better-sqlite3)
- **Validation**: Zod
- **Build Tool**: Rollup
- **Testing**: Jest

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Roadmap

- [x] Project foundation and TypeScript setup
- [ ] SQLite database implementation
- [ ] Data pre-loading system
- [ ] Core recommendation engine
- [ ] CLI command implementation
- [ ] Testing and documentation
- [ ] Performance optimization

For detailed progress tracking, see [PROGRESS.md](./PROGRESS.md).