# Fantasy Football Draft Helper - Project Overview

## Project Goal
Build a TypeScript-based fantasy football draft helper that provides intelligent recommendations for the next best pick based on your current team composition and available players during an **offline draft**.

## Core Features
- **Smart Recommendations**: Analyze current roster and suggest optimal next picks
- **Preloaded Player Database**: Complete player data, stats, and projections loaded before draft
- **Value Analysis**: Calculate player values and budget optimization
- **Position Scarcity Tracking**: Monitor position availability and depth during draft
- **Team Composition Analysis**: Ensure balanced roster construction
- **Simple CLI Interface**: Clean, intuitive interface for draft management

## Key Requirements
- **Language**: TypeScript for type safety and better development experience
- **Draft Format**: Offline draft (no real-time API dependencies during draft)
- **Data Sources**: Preloaded player data from public APIs (ESPN, Sleeper)
- **Offline Operation**: Must function completely without internet during draft
- **User Interface**: Clean, intuitive CLI interface for draft management

## Success Criteria
1. Accurately recommend players based on value, need, and scarcity
2. Provide clear reasoning for recommendations
3. Handle various league settings and scoring systems
4. Optimize budget allocation for auction drafts
5. Function reliably in offline environment

## Target Users
- Individual fantasy football players participating in drafts
- Draft participants who want data-driven insights
- Users who prefer simple, focused tools over complex platforms

## Technical Constraints
- **Offline-First**: Must work completely without internet during draft
- **Preloaded Data**: All player stats, projections, and rankings loaded before draft
- **TypeScript**: Full TypeScript implementation required
- **Performance**: Sub-second recommendations during live draft scenarios
- **Simplicity**: Focus on core functionality without unnecessary complexity