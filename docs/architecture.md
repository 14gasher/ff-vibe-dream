# Architecture

This document describes the system architecture and design principles of the Fantasy Football Draft Helper.

## Overview

The Fantasy Football Draft Helper is built as an offline-first CLI application with a layered architecture that separates concerns and enables testability, maintainability, and extensibility.

## Design Principles

### Offline-First

- All critical functionality works without internet connection
- Data is pre-loaded and cached locally
- External APIs used only for data refresh, not real-time operations

### Single Responsibility

- Each service has a clear, focused responsibility
- Separation of data access, business logic, and presentation
- Modular design enables easy testing and maintenance

### Type Safety

- Full TypeScript implementation with strict mode
- Comprehensive type definitions for all data structures
- Compile-time error detection and IDE support

### Dependency Injection

- Services depend on interfaces, not concrete implementations
- Easy mocking and testing
- Flexible configuration and customization

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLI Layer                            │
├─────────────────────────────────────────────────────────────┤
│  Commands  │  Prompts  │  Displays  │  Error Handling      │
└─────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                     Services Layer                          │
├─────────────────────────────────────────────────────────────┤
│  Draft      │  Recommendation  │  Value      │  Data        │
│  Manager    │  Engine          │  Calculator │  Loader      │
└─────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                      Data Layer                             │
├─────────────────────────────────────────────────────────────┤
│  Database   │  API Clients     │  Schemas    │  Validation  │
│  Service    │  (Sleeper/ESPN)  │  (Zod)      │  Service     │
└─────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                    Storage Layer                            │
├─────────────────────────────────────────────────────────────┤
│  SQLite     │  File System     │  Cache      │  Backups     │
│  Database   │  (Config/Logs)   │  Management │  System      │
└─────────────────────────────────────────────────────────────┘
```

## Layer Descriptions

### CLI Layer

**Responsibility**: User interface and command handling

**Components**:

- **Commands**: Command definitions and argument parsing
- **Prompts**: Interactive user input collection
- **Displays**: Formatted output and tables
- **Error Handling**: User-friendly error messages

**Technologies**: Commander.js, Inquirer.js

### Services Layer

**Responsibility**: Core business logic and algorithms

**Components**:

- **DraftManager**: Draft state management and roster operations
- **RecommendationEngine**: Player recommendation algorithms
- **ValueCalculator**: Advanced analytics and value calculations
- **DataLoader**: External API integration and data processing

**Key Patterns**:

- Dependency injection for testability
- Pure functions for calculations
- Immutable state updates
- Event-driven updates

### Data Layer

**Responsibility**: Data access and external integrations

**Components**:

- **DatabaseService**: SQLite database operations
- **API Clients**: External API integrations (Sleeper, ESPN)
- **Schemas**: Data validation and type safety (Zod)
- **ValidationService**: Data quality assurance

**Key Patterns**:

- Repository pattern for data access
- Factory pattern for API clients
- Adapter pattern for external data mapping
- Validation at boundaries

### Storage Layer

**Responsibility**: Persistent storage and file management

**Components**:

- **SQLite Database**: Primary data storage
- **File System**: Configuration and log files
- **Cache Management**: Temporary data storage
- **Backup System**: Data protection and recovery

## Data Flow

### Pre-Draft Phase

```
External APIs → API Clients → Data Processing → Validation → Database Storage
     ↓              ↓              ↓              ↓              ↓
  Sleeper        Mapping        Enrichment    Quality       SQLite
   ESPN         Transform      Projection     Checks        Cache
```

### Draft Phase

```
User Input → CLI Commands → Services → Database → Response
     ↓           ↓            ↓          ↓         ↓
  Commands    Validation   Business   Data      Formatted
  Arguments   Parsing      Logic      Access    Output
```

### Recommendation Flow

```
Draft State → Value Calculator → Recommendation Engine → Ranked Results
     ↓              ↓                    ↓                    ↓
  Current        VORP/Scarcity      Scoring Algorithm    Top Players
  Roster         Calculations       Risk Assessment      with Reasoning
```

## Key Design Patterns

### Repository Pattern

Abstracts data access behind interfaces:

```typescript
interface PlayerRepository {
  getAvailablePlayers(): Player[];
  getPlayerById(id: string): Player | null;
  updatePlayer(player: Player): void;
}
```

### Strategy Pattern

Enables different recommendation strategies:

```typescript
interface RecommendationStrategy {
  calculateScore(player: Player, context: DraftState): number;
}

class ValueBasedStrategy implements RecommendationStrategy { ... }
class NeedBasedStrategy implements RecommendationStrategy { ... }
```

### Observer Pattern

Enables reactive updates:

```typescript
interface DraftObserver {
  onPlayerDrafted(player: Player, draftState: DraftState): void;
  onBudgetUpdated(budget: BudgetInfo): void;
}
```

### Factory Pattern

Creates configured instances:

```typescript
class ApiClientFactory {
  static createSleeperClient(): SleeperApiClient { ... }
  static createEspnClient(): EspnApiClient { ... }
}
```

## State Management

### Immutable State

All state updates create new objects rather than mutating existing ones:

```typescript
// ❌ Mutable update
draftState.availablePlayers.splice(index, 1);

// ✅ Immutable update
const updatedState = {
  ...draftState,
  availablePlayers: draftState.availablePlayers.filter(p => p.id !== playerId),
};
```

### State Validation

All state transitions are validated:

```typescript
function validateDraftState(state: DraftState): ValidationResult {
  // Validate budget constraints
  // Validate roster requirements
  // Validate data consistency
}
```

## Error Handling Strategy

### Layered Error Handling

Each layer handles errors appropriately:

1. **Storage Layer**: Database connection errors, file system errors
2. **Data Layer**: API failures, validation errors, data corruption
3. **Services Layer**: Business logic errors, calculation failures
4. **CLI Layer**: User input errors, display formatting errors

### Error Types

```typescript
abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly userMessage: string;
}

class DataLoadError extends AppError {
  code = 'DATA_LOAD_ERROR';
  userMessage = 'Failed to load player data. Check your internet connection.';
}

class ValidationError extends AppError {
  code = 'VALIDATION_ERROR';
  userMessage = 'Invalid data detected. Please try refreshing.';
}
```

### Graceful Degradation

The system continues operating when possible:

- If ESPN API fails, use Sleeper data only
- If projections are missing, use historical averages
- If recommendations fail, show basic player list

## Performance Considerations

### Database Optimization

- Comprehensive indexing strategy
- Query optimization for common operations
- Connection pooling and prepared statements
- Batch operations for bulk updates

### Memory Management

- Lazy loading of large datasets
- Efficient data structures (Maps vs Objects)
- Garbage collection friendly patterns
- Resource cleanup in finally blocks

### Caching Strategy

- In-memory caching for frequently accessed data
- File-based caching for API responses
- Cache invalidation based on data freshness
- Configurable cache sizes and TTL

## Security Considerations

### Data Protection

- No sensitive user data stored
- API keys stored securely (if needed)
- Input validation and sanitization
- SQL injection prevention

### API Security

- Rate limiting compliance
- Proper User-Agent headers
- Timeout handling
- Error message sanitization

## Testing Architecture

### Unit Testing

- Pure function testing
- Service layer testing with mocks
- Database operations testing
- Error condition testing

### Integration Testing

- API client testing
- Database integration testing
- End-to-end command testing
- Performance testing

### Test Structure

```
tests/
├── unit/
│   ├── services/
│   ├── utils/
│   └── types/
├── integration/
│   ├── api/
│   ├── database/
│   └── cli/
└── fixtures/
    ├── players.json
    ├── leagues.json
    └── drafts.json
```

## Deployment Architecture

### Build Process

1. TypeScript compilation
2. Bundle creation with Rollup
3. Asset optimization
4. Package generation

### Distribution

- NPM package for global installation
- Standalone executables for different platforms
- Docker container for isolated environments

### Configuration Management

- Environment-based configuration
- User configuration files
- Command-line overrides
- Validation of configuration values

## Monitoring and Observability

### Logging Strategy

- Structured logging with levels
- Performance metrics collection
- Error tracking and reporting
- User action analytics (privacy-compliant)

### Health Checks

- Database connectivity
- API availability
- Data freshness validation
- System resource monitoring

## Future Architecture Considerations

### Scalability

- Multi-user support
- Cloud database options
- Distributed caching
- Microservices architecture

### Extensibility

- Plugin architecture for custom strategies
- API for third-party integrations
- Webhook support for real-time updates
- Custom scoring algorithms

### Technology Evolution

- Migration to newer Node.js versions
- Alternative database options
- Modern CLI frameworks
- Performance optimization opportunities

## Documentation Architecture

### Code Documentation

- TSDoc comments for all public APIs
- Architecture Decision Records (ADRs)
- API documentation generation
- Code examples and tutorials

### User Documentation

- Getting started guides
- Command reference
- Troubleshooting guides
- Best practices documentation

This architecture provides a solid foundation for the current requirements while remaining flexible enough to accommodate future enhancements and scaling needs.
