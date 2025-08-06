import { Command } from 'commander';
import inquirer from 'inquirer';
import { DataLoaderService } from './services/data-loader.js';
import { DraftManager } from './services/draft-manager.js';
import { RecommendationEngine } from './services/recommendation-engine.js';
import { DatabaseService } from './database/database.js';
import type { DraftState } from './types/draft.js';
import type { LeagueSettings } from './types/league.js';
import { DraftFormat, RosterPosition } from './types/enums.js';

/**
 * Fantasy Football Draft Helper CLI
 *
 * An offline-first fantasy football draft helper with advanced recommendations.
 * Provides real-time player recommendations, value analysis, and draft management.
 */

const program = new Command();
const db = DatabaseService.getInstance();
const dataLoader = new DataLoaderService(db);
const draftManager = new DraftManager();
const recommendationEngine = new RecommendationEngine();

// Global state for current draft
let currentDraft: DraftState | null = null;

program
  .name('ff-draft')
  .description('Fantasy Football Draft Helper - Offline-first draft assistant')
  .version('1.0.0');

// Data management commands
const dataCmd = program
  .command('data')
  .description('Manage pre-draft data loading and validation');

dataCmd
  .command('load')
  .description('Load player data from external sources')
  .option('-s, --source <source>', 'Data source (sleeper, espn)', 'sleeper')
  .option('-f, --force', 'Force reload even if data exists')
  .action(async options => {
    try {
      console.log(`Loading player data from ${options.source}...`);

      await dataLoader.loadAllData({
        includeSleeper:
          options.source === 'sleeper' || options.source === 'all',
        includeEspn: options.source === 'espn' || options.source === 'all',
        forceRefresh: options.force,
      });

      console.log('✅ Player data loaded successfully');
    } catch (error: any) {
      console.error('❌ Failed to load data:', error);
      process.exit(1);
    }
  });

dataCmd
  .command('validate')
  .description('Validate loaded player data')
  .action(async () => {
    try {
      console.log('Checking data status...');
      const status = await dataLoader.getDataLoadStatus();

      console.log('\n📊 Data Status Report:');
      console.log(`Last refresh: ${status.lastRefresh || 'Never'}`);
      console.log(`Needs refresh: ${status.needsRefresh ? 'Yes' : 'No'}`);
      console.log('✅ Data check complete');
    } catch (error) {
      console.error('❌ Validation failed:', error);
      process.exit(1);
    }
  });

// Draft management commands
const draftCmd = program
  .command('draft')
  .description('Start or manage a draft session');

draftCmd
  .command('start')
  .description('Start a new draft session')
  .action(async () => {
    try {
      console.log('🏈 Starting new draft session...\n');

      // Get league settings from user
      const leagueSettings = await promptForLeagueSettings();

      // Load all players
      const players = db.getAvailablePlayers();
      if (players.length === 0) {
        console.log('❌ No player data found. Run "ff-draft data load" first.');
        process.exit(1);
      }

      // Initialize draft
      currentDraft = draftManager.initializeDraft(leagueSettings, players);

      console.log('✅ Draft session started!');
      console.log(`League: ${leagueSettings.name}`);
      console.log(`Format: ${leagueSettings.format}`);
      console.log(`Budget: $${leagueSettings.budget || 'N/A'}`);
      console.log(`Teams: ${leagueSettings.teamCount}`);
      console.log(`Players loaded: ${players.length}\n`);

      // Show initial recommendations
      await showRecommendations();
    } catch (error) {
      console.error('❌ Failed to start draft:', error);
      process.exit(1);
    }
  });

draftCmd
  .command('pick <player> [cost]')
  .description('Record a draft pick')
  .action(async (playerName: string, cost?: string) => {
    if (!currentDraft) {
      console.log(
        '❌ No active draft session. Run "ff-draft draft start" first.'
      );
      return;
    }

    try {
      // Find player
      const player = currentDraft.availablePlayers.find(p =>
        p.name.toLowerCase().includes(playerName.toLowerCase())
      );

      if (!player) {
        console.log(`❌ Player "${playerName}" not found or already drafted.`);
        return;
      }

      const draftCost = cost ? parseInt(cost) : player.consensusValue;

      // Confirm pick
      const { confirmed } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirmed',
          message: `Draft ${player.name} (${player.position}) for $${draftCost}?`,
          default: true,
        },
      ]);

      if (!confirmed) {
        console.log('Draft pick cancelled.');
        return;
      }

      // Record the pick
      currentDraft = draftManager.draftPlayer(
        currentDraft,
        player,
        draftCost,
        true
      );

      console.log(`✅ Drafted ${player.name} for $${draftCost}`);
      console.log(`Budget remaining: $${currentDraft.myTeam.budget.remaining}`);

      // Show updated recommendations
      await showRecommendations();
    } catch (error) {
      console.error('❌ Failed to record pick:', error);
    }
  });

// Recommendation commands
program
  .command('recommend')
  .description('Get player recommendations for current draft state')
  .option('-n, --number <count>', 'Number of recommendations to show', '10')
  .action(async options => {
    if (!currentDraft) {
      console.log(
        '❌ No active draft session. Run "ff-draft draft start" first.'
      );
      return;
    }

    await showRecommendations(parseInt(options.number));
  });

// Status commands
program
  .command('status')
  .description('Show current draft status and team information')
  .action(async () => {
    if (!currentDraft) {
      console.log(
        '❌ No active draft session. Run "ff-draft draft start" first.'
      );
      return;
    }

    showDraftStatus();
  });

// Watch list commands
program
  .command('watch <action> [player]')
  .description('Manage watch list (add/remove/list)')
  .action(async (action: string, playerName?: string) => {
    if (!currentDraft) {
      console.log(
        '❌ No active draft session. Run "ff-draft draft start" first.'
      );
      return;
    }

    try {
      if (action === 'add' && playerName) {
        const player = currentDraft.availablePlayers.find(p =>
          p.name.toLowerCase().includes(playerName.toLowerCase())
        );

        if (!player) {
          console.log(`❌ Player "${playerName}" not found.`);
          return;
        }

        currentDraft = draftManager.addToWatchList(currentDraft, player);
        console.log(`✅ Added ${player.name} to watch list`);
      } else if (action === 'remove' && playerName) {
        const player = currentDraft.watchList.find(p =>
          p.name.toLowerCase().includes(playerName.toLowerCase())
        );

        if (!player) {
          console.log(`❌ Player "${playerName}" not found in watch list.`);
          return;
        }

        currentDraft = draftManager.removeFromWatchList(
          currentDraft,
          player.id
        );
        console.log(`✅ Removed ${player.name} from watch list`);
      } else if (action === 'list') {
        console.log('\n📋 Watch List:');
        if (currentDraft.watchList.length === 0) {
          console.log('  (empty)');
        } else {
          currentDraft.watchList.forEach((player, index) => {
            console.log(
              `  ${index + 1}. ${player.name} (${player.position}) - $${player.consensusValue}`
            );
          });
        }
      } else {
        console.log('Usage: ff-draft watch <add|remove|list> [player]');
      }
    } catch (error) {
      console.error('❌ Watch list operation failed:', error);
    }
  });

// Export commands
program
  .command('export')
  .description('Export draft results')
  .option('-f, --format <format>', 'Export format (json, csv)', 'json')
  .action(async options => {
    if (!currentDraft) {
      console.log(
        '❌ No active draft session. Run "ff-draft draft start" first.'
      );
      return;
    }

    try {
      const results = draftManager.exportDraftResults(currentDraft);

      if (options.format === 'json') {
        console.log(JSON.stringify(results, null, 2));
      } else {
        console.log('CSV export not yet implemented');
      }
    } catch (error) {
      console.error('❌ Export failed:', error);
    }
  });

// Helper functions
async function promptForLeagueSettings(): Promise<LeagueSettings> {
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: 'League name:',
      default: 'My League',
    },
    {
      type: 'list',
      name: 'format',
      message: 'Draft format:',
      choices: [
        { name: 'Auction', value: DraftFormat.AUCTION },
        { name: 'Snake', value: DraftFormat.SNAKE },
      ],
    },
    {
      type: 'number',
      name: 'teamCount',
      message: 'Number of teams:',
      default: 12,
      validate: (value: any) => value > 0 && value <= 20,
    },
    {
      type: 'number',
      name: 'budget',
      message: 'Auction budget (0 for snake draft):',
      default: 200,
      when: (answers: any) => answers.format === DraftFormat.AUCTION,
    },
  ]);

  return {
    name: answers.name,
    format: answers.format,
    teamCount: answers.teamCount,
    budget: answers.budget || undefined,
    scoringSystem: {
      passing: { yards: 0.04, touchdowns: 4, interceptions: -2 },
      rushing: { yards: 0.1, touchdowns: 6 },
      receiving: { receptions: 1, yards: 0.1, touchdowns: 6 },
      misc: { fumbles: -2, twoPointConversions: 2 },
    },
    rosterSettings: {
      positions: [
        { position: RosterPosition.QB, min: 1, max: 2 },
        { position: RosterPosition.RB, min: 2, max: 4 },
        { position: RosterPosition.WR, min: 2, max: 4 },
        { position: RosterPosition.TE, min: 1, max: 2 },
        { position: RosterPosition.FLEX, min: 1, max: 1 },
        { position: RosterPosition.K, min: 1, max: 1 },
        { position: RosterPosition.DST, min: 1, max: 1 },
      ],
      benchSize: 6,
      irSlots: 1,
      totalRosterSize: 16,
    },
  };
}

async function showRecommendations(count: number = 10): Promise<void> {
  if (!currentDraft) return;

  console.log('\n🎯 Top Recommendations:');
  console.log('─'.repeat(80));

  const recommendations = recommendationEngine.generateRecommendations(
    currentDraft,
    count
  );

  recommendations.forEach((rec, index) => {
    const player = rec.player;
    const reasoning = rec.reasoning
      .slice(0, 2)
      .map(r => r.description)
      .join(', ');

    console.log(
      `${index + 1}. ${player.name} (${player.position}) - $${player.consensusValue}`
    );
    console.log(
      `   Score: ${rec.score.toFixed(1)} | VORP: ${rec.value.valueOverReplacement.toFixed(1)} | ${reasoning}`
    );
    console.log('');
  });
}

function showDraftStatus(): void {
  if (!currentDraft) return;

  const team = currentDraft.myTeam;
  const budgetStatus = draftManager.getBudgetStatus(team);
  const needs = draftManager.getRosterNeeds(team, currentDraft.league);

  console.log('\n📊 Draft Status:');
  console.log('─'.repeat(50));
  console.log(`Pick: ${currentDraft.currentPick}`);
  console.log(
    `Budget: $${team.budget.remaining}/$${team.budget.total} (${budgetStatus.message})`
  );
  console.log(`Players drafted: ${team.draftHistory.length}`);

  console.log('\n🎯 Roster Needs:');
  if (needs.length === 0) {
    console.log('  All positions filled!');
  } else {
    needs.forEach(need => {
      const priority =
        need.priority === 'critical'
          ? '🔴'
          : need.priority === 'high'
            ? '🟡'
            : '🟢';
      console.log(`  ${priority} ${need.position}: ${need.needed} needed`);
    });
  }

  console.log('\n👥 Current Roster:');
  team.roster
    .filter(slot => slot.player)
    .forEach(slot => {
      const player = slot.player!;
      console.log(
        `  ${slot.position}: ${player.name} ($${player.draftData.draftPrice || 0})`
      );
    });
}

program.parse();
