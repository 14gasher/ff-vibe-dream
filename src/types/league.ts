import { DraftFormat, RosterPosition } from './enums.js';

export interface ScoringSystem {
  passing: {
    yards: number;
    touchdowns: number;
    interceptions: number;
  };
  rushing: {
    yards: number;
    touchdowns: number;
  };
  receiving: {
    receptions: number;
    yards: number;
    touchdowns: number;
  };
  misc: {
    fumbles: number;
    twoPointConversions: number;
  };
}

export interface RosterRequirement {
  position: RosterPosition;
  min: number;
  max: number;
}

export interface RosterSettings {
  positions: RosterRequirement[];
  benchSize: number;
  irSlots: number;
  totalRosterSize: number;
}

export interface LeagueSettings {
  name: string;
  format: DraftFormat;
  scoringSystem: ScoringSystem;
  rosterSettings: RosterSettings;
  budget?: number;
  teamCount: number;
}
