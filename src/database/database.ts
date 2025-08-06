import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { Player, DraftState, DraftPick } from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class DatabaseService {
  private db: Database.Database;
  private static instance: DatabaseService;

  private constructor(dbPath: string = 'data/fantasy-football.db') {
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initializeDatabase();
  }

  public static getInstance(dbPath?: string): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService(dbPath);
    }
    return DatabaseService.instance;
  }

  private initializeDatabase(): void {
    const schemaPath = join(__dirname, 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');
    this.db.exec(schema);
  }

  public close(): void {
    this.db.close();
  }

  public backup(backupPath: string): void {
    this.db.backup(backupPath);
  }

  public restore(backupPath: string): void {
    this.db.close();
    const backupDb = new Database(backupPath, { readonly: true });
    this.db = new Database(this.db.name);
    backupDb.backup(this.db.name);
    backupDb.close();
  }

  // Player operations
  public insertPlayer(player: Player): void {
    const insertPlayer = this.db.prepare(`
      INSERT OR REPLACE INTO players (
        id, name, position, team, bye_week, adp, consensus_value,
        injury_status, is_rookie, years_experience, last_updated, data_source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertProjections = this.db.prepare(`
      INSERT OR REPLACE INTO player_projections (
        player_id, passing_yards, passing_tds, interceptions,
        rushing_yards, rushing_tds, receptions, receiving_yards,
        receiving_tds, fumbles, fantasy_points, games_played
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = this.db.transaction(() => {
      insertPlayer.run(
        player.id,
        player.name,
        player.position,
        player.team,
        player.byeWeek,
        player.adp,
        player.consensusValue,
        player.injuryStatus,
        player.isRookie,
        player.yearsExperience,
        player.lastUpdated.toISOString(),
        player.dataSource
      );

      insertProjections.run(
        player.id,
        player.projections.passingYards,
        player.projections.passingTDs,
        player.projections.interceptions,
        player.projections.rushingYards,
        player.projections.rushingTDs,
        player.projections.receptions,
        player.projections.receivingYards,
        player.projections.receivingTDs,
        player.projections.fumbles,
        player.projections.fantasyPoints,
        player.projections.gamesPlayed
      );
    });

    transaction();
  }

  public insertPlayers(players: Player[]): void {
    const transaction = this.db.transaction(() => {
      for (const player of players) {
        this.insertPlayer(player);
      }
    });
    transaction();
  }

  public getPlayer(id: string): Player | null {
    const query = this.db.prepare(`
      SELECT 
        p.*,
        proj.passing_yards, proj.passing_tds, proj.interceptions,
        proj.rushing_yards, proj.rushing_tds, proj.receptions,
        proj.receiving_yards, proj.receiving_tds, proj.fumbles,
        proj.fantasy_points, proj.games_played
      FROM players p
      LEFT JOIN player_projections proj ON p.id = proj.player_id
      WHERE p.id = ?
    `);

    const row = query.get(id) as any;
    if (!row) return null;

    return this.mapRowToPlayer(row);
  }

  public getAvailablePlayers(draftSessionId?: string): Player[] {
    let query: Database.Statement;

    if (draftSessionId) {
      query = this.db.prepare(`
        SELECT 
          p.*,
          proj.passing_yards, proj.passing_tds, proj.interceptions,
          proj.rushing_yards, proj.rushing_tds, proj.receptions,
          proj.receiving_yards, proj.receiving_tds, proj.fumbles,
          proj.fantasy_points, proj.games_played
        FROM players p
        LEFT JOIN player_projections proj ON p.id = proj.player_id
        WHERE p.id NOT IN (
          SELECT player_id FROM draft_picks WHERE draft_session_id = ?
        )
        ORDER BY p.adp ASC
      `);
      return query.all(draftSessionId).map(this.mapRowToPlayer);
    } else {
      query = this.db.prepare(`
        SELECT 
          p.*,
          proj.passing_yards, proj.passing_tds, proj.interceptions,
          proj.rushing_yards, proj.rushing_tds, proj.receptions,
          proj.receiving_yards, proj.receiving_tds, proj.fumbles,
          proj.fantasy_points, proj.games_played
        FROM players p
        LEFT JOIN player_projections proj ON p.id = proj.player_id
        ORDER BY p.adp ASC
      `);
      return query.all().map(this.mapRowToPlayer);
    }
  }

  public searchPlayers(searchTerm: string, limit: number = 50): Player[] {
    const query = this.db.prepare(`
      SELECT 
        p.*,
        proj.passing_yards, proj.passing_tds, proj.interceptions,
        proj.rushing_yards, proj.rushing_tds, proj.receptions,
        proj.receiving_yards, proj.receiving_tds, proj.fumbles,
        proj.fantasy_points, proj.games_played
      FROM players p
      LEFT JOIN player_projections proj ON p.id = proj.player_id
      WHERE p.name LIKE ? OR p.team LIKE ?
      ORDER BY p.adp ASC
      LIMIT ?
    `);

    const searchPattern = `%${searchTerm}%`;
    return query
      .all(searchPattern, searchPattern, limit)
      .map(this.mapRowToPlayer);
  }

  // Draft session operations
  public createDraftSession(draftState: DraftState): string {
    const insertSession = this.db.prepare(`
      INSERT INTO draft_sessions (
        id, league_name, draft_format, team_count, budget, current_pick, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertScoring = this.db.prepare(`
      INSERT INTO league_scoring (
        draft_session_id, passing_yards, passing_tds, interceptions,
        rushing_yards, rushing_tds, receptions, receiving_yards,
        receiving_tds, fumbles, two_point_conversions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertRosterReq = this.db.prepare(`
      INSERT INTO roster_requirements (draft_session_id, position, min_count, max_count)
      VALUES (?, ?, ?, ?)
    `);

    const sessionId = `draft_${Date.now()}`;

    const transaction = this.db.transaction(() => {
      insertSession.run(
        sessionId,
        draftState.league.name,
        draftState.league.format,
        draftState.league.teamCount,
        draftState.league.budget,
        draftState.currentPick,
        draftState.isActive
      );

      insertScoring.run(
        sessionId,
        draftState.league.scoringSystem.passing.yards,
        draftState.league.scoringSystem.passing.touchdowns,
        draftState.league.scoringSystem.passing.interceptions,
        draftState.league.scoringSystem.rushing.yards,
        draftState.league.scoringSystem.rushing.touchdowns,
        draftState.league.scoringSystem.receiving.receptions,
        draftState.league.scoringSystem.receiving.yards,
        draftState.league.scoringSystem.receiving.touchdowns,
        draftState.league.scoringSystem.misc.fumbles,
        draftState.league.scoringSystem.misc.twoPointConversions
      );

      for (const req of draftState.league.rosterSettings.positions) {
        insertRosterReq.run(sessionId, req.position, req.min, req.max);
      }
    });

    transaction();
    return sessionId;
  }

  public recordDraftPick(
    sessionId: string,
    pick: DraftPick,
    isMyPick: boolean = false
  ): void {
    const query = this.db.prepare(`
      INSERT INTO draft_picks (
        draft_session_id, player_id, cost, round, pick_number, is_my_pick, timestamp, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    query.run(
      sessionId,
      pick.player.id,
      pick.cost,
      pick.round,
      pick.pickNumber,
      isMyPick,
      pick.timestamp.toISOString(),
      null
    );
  }

  public getDraftPicks(sessionId: string): DraftPick[] {
    const query = this.db.prepare(`
      SELECT dp.*, p.name as player_name, p.position, p.team
      FROM draft_picks dp
      JOIN players p ON dp.player_id = p.id
      WHERE dp.draft_session_id = ?
      ORDER BY dp.timestamp ASC
    `);

    return query.all(sessionId).map((row: any) => ({
      player: {
        id: row.player_id,
        name: row.player_name,
        position: row.position,
        team: row.team,
      } as Player,
      cost: row.cost,
      timestamp: new Date(row.timestamp),
      round: row.round,
      pickNumber: row.pick_number,
    }));
  }

  // Watch list operations
  public addToWatchList(
    sessionId: string,
    playerId: string,
    priority: number = 1,
    notes?: string
  ): void {
    const query = this.db.prepare(`
      INSERT OR REPLACE INTO watch_list (draft_session_id, player_id, priority, notes)
      VALUES (?, ?, ?, ?)
    `);
    query.run(sessionId, playerId, priority, notes);
  }

  public removeFromWatchList(sessionId: string, playerId: string): void {
    const query = this.db.prepare(`
      DELETE FROM watch_list WHERE draft_session_id = ? AND player_id = ?
    `);
    query.run(sessionId, playerId);
  }

  public getWatchList(sessionId: string): Player[] {
    const query = this.db.prepare(`
      SELECT 
        p.*,
        proj.passing_yards, proj.passing_tds, proj.interceptions,
        proj.rushing_yards, proj.rushing_tds, proj.receptions,
        proj.receiving_yards, proj.receiving_tds, proj.fumbles,
        proj.fantasy_points, proj.games_played,
        wl.priority, wl.notes
      FROM watch_list wl
      JOIN players p ON wl.player_id = p.id
      LEFT JOIN player_projections proj ON p.id = proj.player_id
      WHERE wl.draft_session_id = ?
      ORDER BY wl.priority ASC, p.adp ASC
    `);

    return query.all(sessionId).map(this.mapRowToPlayer);
  }

  // Data metadata operations
  public updateDataMetadata(
    source: string,
    playerCount: number,
    status: string,
    errorMessage?: string
  ): void {
    const query = this.db.prepare(`
      INSERT OR REPLACE INTO data_metadata (source, last_updated, player_count, status, error_message)
      VALUES (?, CURRENT_TIMESTAMP, ?, ?, ?)
    `);
    query.run(source, playerCount, status, errorMessage);
  }

  public getDataMetadata(source: string): any {
    const query = this.db.prepare(`
      SELECT * FROM data_metadata WHERE source = ?
    `);
    return query.get(source);
  }

  private mapRowToPlayer(row: any): Player {
    return {
      id: row.id,
      name: row.name,
      position: row.position,
      team: row.team,
      byeWeek: row.bye_week,
      adp: row.adp,
      consensusValue: row.consensus_value,
      injuryStatus: row.injury_status,
      isRookie: Boolean(row.is_rookie),
      yearsExperience: row.years_experience,
      lastUpdated: new Date(row.last_updated),
      dataSource: row.data_source,
      projections: {
        passingYards: row.passing_yards,
        passingTDs: row.passing_tds,
        interceptions: row.interceptions,
        rushingYards: row.rushing_yards,
        rushingTDs: row.rushing_tds,
        receptions: row.receptions,
        receivingYards: row.receiving_yards,
        receivingTDs: row.receiving_tds,
        fumbles: row.fumbles,
        fantasyPoints: row.fantasy_points,
        gamesPlayed: row.games_played,
      },
      stats: {
        weeklyStats: [],
        seasonTotal: {
          fantasyPoints: row.fantasy_points,
          gamesPlayed: row.games_played,
        },
      },
      historicalData: {
        previousSeasons: [],
        valueConsistency: 0,
        trendDirection: 'stable',
      },
      draftData: {
        status: 'available',
      },
    } as Player;
  }
}
