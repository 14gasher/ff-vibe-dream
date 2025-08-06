# System Architecture and Tech Stack

## Architecture Overview

### Simple Offline Architecture
```
┌─────────────────────────────────────────────────────────────┐
│                    PRE-DRAFT PHASE                          │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐    ┌─────────────────┐                │
│  │  External APIs  │───►│  Data Loader    │                │
│  │ (Sleeper, ESPN) │    │   & Processor   │                │
│  └─────────────────┘    └─────────────────┘                │
│                                 │                           │
│                                 ▼                           │
│                        ┌─────────────────┐                 │
│                        │  Local SQLite   │                 │
│                        │   Database      │                 │
│                        └─────────────────┘                 │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     DRAFT PHASE                             │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐    ┌─────────────────┐                │
│  │     CLI UI      │◄──►│ Draft Manager   │                │
│  │   Interface     │    │  (Offline)      │                │
│  └─────────────────┘    └─────────────────┘                │
│                                 │                           │
│                                 ▼                           │
│                        ┌─────────────────┐                 │
│                        │  Local SQLite   │                 │
│                        │   Database      │                 │
│                        └─────────────────┘                 │
└─────────────────────────────────────────────────────────────┘
```

### Component Architecture
```
┌─────────────────────────────────────────────────────────────┐
│                     User Interface Layer                    │
├─────────────────────────────────────────────────────────────┤
│  Draft Interface  │  Player Search  │  Team Management     │
│  Recommendations  │  Budget Tracker │  Status Display      │
└─────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│                    Business Logic Layer                     │
├─────────────────────────────────────────────────────────────┤
│  Recommendation   │  Value Calculator │  Position Analyzer │
│  Engine           │  Budget Optimizer │  Scarcity Tracker  │
└─────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│                     Data Management Layer                   │
├─────────────────────────────────────────────────────────────┤
│  Data Pre-loader  │  Data Normalizer  │  Local Storage     │
│  Cache Manager    │  Error Handler    │  Backup Manager    │
└─────────────────────────────────────────────────────────────┘
```

## Tech Stack

### Core Technologies
- **Language**: TypeScript 5.x
- **Runtime**: Node.js 18+ (for backend/CLI)
- **Package Manager**: npm or pnpm
- **Build Tool**: Vite or Webpack
- **Testing**: Jest + Testing Library

### Interface Options
**Primary: CLI Tool**
- **Framework**: Commander.js
- **UI**: Inquirer.js for interactive prompts
- **Display**: Blessed for rich terminal UI

**Future: Web Application**
- **Framework**: React 18 with TypeScript
- **State Management**: Zustand
- **UI Library**: Tailwind CSS

### Data Layer
- **Database**: SQLite for local storage (offline-first)
- **HTTP Client**: Axios for pre-draft API calls
- **Validation**: Zod for runtime type checking
- **ORM**: Better-sqlite3 for high-performance local queries

### Development Tools
- **Linting**: ESLint with TypeScript rules
- **Formatting**: Prettier
- **Git Hooks**: Husky + lint-staged
- **Documentation**: TypeDoc
- **Bundling**: Rollup or esbuild

## Recommended Implementation Approach

### Phase 1: Core CLI (Week 1)
Start with command-line interface optimized for offline drafts:
- Pre-draft data loading and validation
- SQLite database setup
- Basic recommendation engine

### Phase 2: Draft Management (Week 2)
Add draft functionality:
- Draft state management
- Advanced recommendation algorithms
- Rich terminal UI for draft management

### Phase 3: Polish (Week 3)
Finalize and optimize:
- Testing and bug fixes
- Performance optimization
- Documentation

## Project Structure
```
fantasy-football-helper/
├── src/
│   ├── core/                    # Core business logic
│   │   ├── recommendation/      # Recommendation engine
│   │   ├── valuation/          # Player valuation
│   │   ├── analysis/           # Position/scarcity analysis
│   │   └── optimization/       # Budget optimization
│   ├── data/                   # Data access layer
│   │   ├── preloader/         # Pre-draft data loading
│   │   ├── storage/           # SQLite database layer
│   │   └── models/            # Data models
│   ├── ui/                    # User interface
│   │   └── cli/              # CLI interface
│   │       ├── commands/     # CLI commands
│   │       ├── displays/     # Terminal UI components
│   │       └── prompts/      # Interactive prompts
│   ├── utils/                 # Utility functions
│   ├── types/                 # TypeScript type definitions
│   └── config/                # Configuration management
├── data/                      # Local data storage
│   ├── players.db            # SQLite database
│   ├── cache/                # Cached API responses
│   └── backups/              # Draft state backups
├── config/                    # Configuration files
│   ├── league-settings.json  # League configuration
│   └── app-config.json       # Application settings
├── tests/                     # Test files
├── docs/                      # Documentation
└── scripts/                   # Utility scripts
    ├── data-loader.ts        # Pre-draft data loading
    └── backup-restore.ts     # Backup/restore utilities
```

## Key Design Principles

### 1. Offline-First Architecture
- All functionality works without internet connection
- Local SQLite database as single source of truth during draft

### 2. Data Integrity
- Comprehensive validation for all external data sources
- Automatic backup and recovery mechanisms

### 3. Performance Optimization
- Pre-loaded data eliminates API latency during draft
- Efficient SQLite queries for real-time recommendations

### 4. Reliability and Resilience
- Manual override capabilities for all automated features
- Comprehensive error logging and recovery procedures

### 5. User Experience Focus
- Clean terminal UI for engaging CLI experience
- Clear visual indicators for data status
- Intuitive commands optimized for draft-time pressure

### 6. Simplicity
- Focus on core functionality without unnecessary complexity
- Single-user design eliminates multi-user coordination issues