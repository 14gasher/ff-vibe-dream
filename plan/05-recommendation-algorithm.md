# Recommendation Algorithm Design

## Algorithm Overview

The recommendation engine uses a multi-factor scoring system that evaluates players based on:
1. **Value Score** - Player's projected value vs. current cost
2. **Need Score** - How much the player fills a roster need
3. **Scarcity Score** - Position scarcity and tier dropoffs
4. **Opportunity Score** - Upside potential and ceiling
5. **Risk Score** - Injury risk and consistency factors

## Core Recommendation Formula

```typescript
interface RecommendationScore {
  total: number; // 0-100 scale
  components: {
    value: number;      // 0-30 points
    need: number;       // 0-25 points  
    scarcity: number;   // 0-20 points
    opportunity: number; // 0-15 points
    risk: number;       // 0-10 points (penalty)
  };
}

function calculateRecommendationScore(
  player: Player,
  team: FantasyTeam,
  draftState: DraftState,
  leagueSettings: LeagueSettings
): RecommendationScore {
  const value = calculateValueScore(player, draftState);
  const need = calculateNeedScore(player, team, leagueSettings);
  const scarcity = calculateScarcityScore(player, draftState);
  const opportunity = calculateOpportunityScore(player);
  const risk = calculateRiskPenalty(player);
  
  return {
    total: Math.max(0, value + need + scarcity + opportunity - risk),
    components: { value, need, scarcity, opportunity, risk }
  };
}
```

## Value Score Calculation (0-30 points)

```typescript
function calculateValueScore(player: Player, draftState: DraftState): number {
  // Value Over Replacement Player (VORP)
  const replacementValue = getReplacementPlayerValue(player.position, draftState);
  const vorp = player.projections.fantasyPoints - replacementValue;
  
  // Price efficiency (projected value vs current cost)
  const projectedAuctionValue = calculateProjectedValue(player, draftState);
  const currentPrice = player.auctionValue;
  const priceEfficiency = (projectedAuctionValue - currentPrice) / projectedAuctionValue;
  
  // Combine VORP and price efficiency
  const vorpScore = Math.min(15, (vorp / 50) * 15); // Cap at 15 points
  const efficiencyScore = Math.min(15, priceEfficiency * 15); // Cap at 15 points
  
  return Math.max(0, vorpScore + efficiencyScore);
}

function getReplacementPlayerValue(position: Position, draftState: DraftState): number {
  const availablePlayers = draftState.availablePlayers
    .filter(p => p.position === position)
    .sort((a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints);
  
  // Replacement level = player at position where supply meets demand
  const demandIndex = calculatePositionDemand(position, draftState);
  const replacementPlayer = availablePlayers[demandIndex];
  
  return replacementPlayer?.projections.fantasyPoints || 0;
}
```

## Need Score Calculation (0-25 points)

```typescript
function calculateNeedScore(
  player: Player, 
  team: FantasyTeam, 
  settings: LeagueSettings
): number {
  const positionNeed = calculatePositionNeed(player.position, team, settings);
  const depthNeed = calculateDepthNeed(player.position, team, settings);
  const flexibilityBonus = calculateFlexibilityBonus(player, team, settings);
  
  return Math.min(25, positionNeed + depthNeed + flexibilityBonus);
}

function calculatePositionNeed(
  position: Position,
  team: FantasyTeam,
  settings: LeagueSettings
): number {
  const requirement = settings.rosterSettings.positions
    .find(p => p.position === position);
  
  if (!requirement) return 0;
  
  const currentCount = team.roster
    .filter(slot => slot.position === position && slot.player)
    .length;
  
  const needed = requirement.min - currentCount;
  
  if (needed > 0) {
    return Math.min(15, needed * 7.5); // 7.5 points per missing starter
  }
  
  // Bonus for depth if under max
  const depthNeeded = requirement.max - currentCount;
  return depthNeeded > 0 ? Math.min(5, depthNeeded * 2.5) : 0;
}
```

## Scarcity Score Calculation (0-20 points)

```typescript
function calculateScarcityScore(player: Player, draftState: DraftState): number {
  const positionScarcity = draftState.positionScarcity
    .find(ps => ps.position === player.position);
  
  if (!positionScarcity) return 0;
  
  // Base scarcity score (0-10)
  const baseScarcity = (positionScarcity.scarcityScore / 10) * 10;
  
  // Tier dropoff bonus (0-10)
  const tierBonus = calculateTierDropoffBonus(player, draftState);
  
  return Math.min(20, baseScarcity + tierBonus);
}

function calculateTierDropoffBonus(player: Player, draftState: DraftState): number {
  const samePositionPlayers = draftState.availablePlayers
    .filter(p => p.position === player.position)
    .sort((a, b) => b.projections.fantasyPoints - a.projections.fantasyPoints);
  
  const playerIndex = samePositionPlayers.findIndex(p => p.id === player.id);
  if (playerIndex === -1) return 0;
  
  // Check if there's a significant dropoff after this player
  const nextPlayer = samePositionPlayers[playerIndex + 1];
  if (!nextPlayer) return 5; // Last player at position
  
  const pointsDropoff = player.projections.fantasyPoints - nextPlayer.projections.fantasyPoints;
  
  // Significant dropoff = 20+ points difference
  if (pointsDropoff >= 20) return 10;
  if (pointsDropoff >= 10) return 5;
  if (pointsDropoff >= 5) return 2;
  
  return 0;
}
```

## Opportunity Score Calculation (0-15 points)

```typescript
function calculateOpportunityScore(player: Player): number {
  const ceilingScore = calculateCeilingScore(player);
  const upsideScore = calculateUpsideScore(player);
  const situationScore = calculateSituationScore(player);
  
  return Math.min(15, ceilingScore + upsideScore + situationScore);
}

function calculateCeilingScore(player: Player): number {
  // Based on historical high performances and target share
  const weeklyVariance = calculateWeeklyVariance(player);
  const highWeekPerformances = countHighWeekPerformances(player);
  
  // Higher variance can mean higher ceiling
  const varianceScore = Math.min(3, weeklyVariance / 10);
  const consistencyScore = Math.min(2, highWeekPerformances / 5);
  
  return varianceScore + consistencyScore;
}

function calculateUpsideScore(player: Player): number {
  // Factors: age, opportunity, team situation
  let score = 0;
  
  // Age factor (younger players have more upside)
  if (player.yearsExperience <= 2) score += 3;
  else if (player.yearsExperience <= 4) score += 2;
  else if (player.yearsExperience <= 6) score += 1;
  
  // Rookie bonus
  if (player.isRookie) score += 2;
  
  // Breakout candidate (based on opportunity metrics)
  if (isBreakoutCandidate(player)) score += 3;
  
  return Math.min(5, score);
}
```

## Risk Penalty Calculation (0-10 points penalty)

```typescript
function calculateRiskPenalty(player: Player): number {
  const injuryRisk = calculateInjuryRisk(player);
  const consistencyRisk = calculateConsistencyRisk(player);
  const situationRisk = calculateSituationRisk(player);
  
  return Math.min(10, injuryRisk + consistencyRisk + situationRisk);
}

function calculateInjuryRisk(player: Player): number {
  let risk = 0;
  
  switch (player.injuryStatus) {
    case InjuryStatus.OUT:
    case InjuryStatus.IR:
      risk += 8;
      break;
    case InjuryStatus.DOUBTFUL:
      risk += 5;
      break;
    case InjuryStatus.QUESTIONABLE:
      risk += 2;
      break;
  }
  
  // Historical injury frequency
  const injuryHistory = getInjuryHistory(player);
  if (injuryHistory.missedGamesLastTwoYears > 8) risk += 2;
  else if (injuryHistory.missedGamesLastTwoYears > 4) risk += 1;
  
  return Math.min(5, risk);
}
```

## Advanced Features

### Dynamic Tier Adjustments
```typescript
function adjustForDraftProgression(
  recommendations: PlayerRecommendation[],
  draftState: DraftState
): PlayerRecommendation[] {
  const draftProgress = draftState.currentPick / (draftState.league.teams.length * 16);
  
  return recommendations.map(rec => {
    // Increase need score weight as draft progresses
    if (draftProgress > 0.5) {
      rec.score = rec.score * (1 + (draftProgress - 0.5) * 0.3);
    }
    
    // Increase scarcity weight in later rounds
    if (draftProgress > 0.7) {
      const scarcityBonus = rec.reasoning
        .find(r => r.type === ReasonType.SCARCITY)?.impact || 0;
      rec.score += scarcityBonus * 0.5;
    }
    
    return rec;
  });
}
```

### Budget Optimization
```typescript
function optimizeBudgetAllocation(
  team: FantasyTeam,
  draftState: DraftState,
  settings: LeagueSettings
): BudgetStrategy {
  const remainingPositions = calculateRemainingNeeds(team, settings);
  const remainingBudget = team.budget.remaining;
  const averagePlayerCosts = calculateAveragePositionCosts(draftState);
  
  return {
    maxBidByPosition: calculateMaxBids(remainingPositions, remainingBudget, averagePlayerCosts),
    reservedForStars: Math.floor(remainingBudget * 0.6),
    reservedForDepth: Math.floor(remainingBudget * 0.4),
    emergencyFund: Math.max(1, Math.floor(remainingBudget * 0.1))
  };
}
```

### Machine Learning Integration (Future Enhancement)
```typescript
interface MLModel {
  predictPlayerValue(player: Player, context: DraftContext): number;
  predictPositionScarcity(position: Position, draftState: DraftState): number;
  recommendOptimalBid(player: Player, team: FantasyTeam, draftState: DraftState): number;
}

// Train model on historical draft data
function trainRecommendationModel(historicalDrafts: DraftHistory[]): MLModel {
  // Implementation would use TensorFlow.js or similar
  // Train on features: player stats, draft position, final value, etc.
  // Return trained model for predictions
}
```

## Algorithm Tuning Parameters

```typescript
interface AlgorithmConfig {
  weights: {
    value: number;      // Default: 0.30
    need: number;       // Default: 0.25
    scarcity: number;   // Default: 0.20
    opportunity: number; // Default: 0.15
    risk: number;       // Default: 0.10
  };
  
  thresholds: {
    tierDropoffMinimum: number;    // Default: 5 points
    scarcityThreshold: number;     // Default: 7/10
    highRiskPenalty: number;       // Default: 5 points
    budgetReserveRatio: number;    // Default: 0.1 (10%)
  };
  
  adjustments: {
    lateRoundNeedBoost: number;    // Default: 1.3x
    earlyRoundValueBoost: number;  // Default: 1.2x
    rookieUpsideBonus: number;     // Default: 2 points
  };
}
```