import { build } from 'esbuild';
import { mkdirSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { assertRuntime } from './runtime.mjs';
import { siteSuites } from './site-suites.mjs';

assertRuntime();
mkdirSync('.test-output', { recursive: true });
const unitOnly = process.argv.includes('--unit');
const integrationOnly = process.argv.includes('--integration');
if (unitOnly && integrationOnly) throw new Error('Choose --unit or --integration, not both.');
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', windowsHide: true, timeout: 180_000 });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
if (!integrationOnly) {
  const suites = readdirSync('tests').filter(name => name.endsWith('.test.ts')).sort();
  if (!suites.length) throw new Error('No unit tests found.');
  await build({ entryPoints: suites.map(name => `tests/${name}`), bundle: true, platform: 'node', format: 'esm',
    outdir: '.test-output', outExtension: { '.js': '.mjs' } });
  run(['--test', ...suites.map(name => `.test-output/${name.replace(/\.ts$/, '.mjs')}`)]);
}
if (!unitOnly) {
  // These suites run handlers locally with isolated persistence. Legacy scripts
  // requiring a running Worker are separate and must never target production.
  const suites = [
    ...siteSuites,
    'club-presentation-ui',
    'eye-care-ui',
    'image-loading-ui', 'photo-read-api', 'photo-auth-api', 'photo-variants-runtime', 'app-select-ui', 'booking-claims-api', 'booking-claims-ui', 'audit-log-api', 'audit-log-ui',
    'incremental-club-read', 'history-key-read', 'live-history-read', 'club-reader', 'club-writer', 'audit-archive', 'club-activity-api', 'club-entry-ui', 'deferred-render-ui',
    'winning-streak-api-ui', 'ranking-breakdown-ui', 'avatar-fire-ui',
    'score-conflict-api', 'score-conflict-ui',
    'compact-match-ui', 'points-participation-api', 'points-participation-ui', 'points-auto-start-api',
    'owner-rating-ui', 'pet-story-logs-api', 'pet-story-logs-ui', 'realm-history-api', 'realm-history-ui', 'event-ranking-ui',
    'account-notice-api', 'activity-notice-api', 'tarn-session', 'tarn-play',
    'pet-story-api', 'pet-namefall-api', 'pet-weekly-api', 'pet-soul-release-api', 'pet-weekly-ui', 'pet-daily-dungeon-api', 'pet-lingxu-api', 'pet-lingxu-ui', 'pet-world-api', 'pet-world-ui', 'lingyuan-api', 'lingyuan-ui', 'pet-bots-api',
    'bonus-popup-ui', 'pet-news-popup-ui', 'pet-duel-ui', 'phone-prompt-ui', 'bond-ui', 'gift-art-ui', 'team-bond-ui', 'player-directory-ui', 'pairing-odds-ui', 'concurrent-lineup-api', 'club-lineup-sync-ui', 'round-lineup-sync-ui',
    'published-swap-api', 'published-swap-ui',
    'early-score-api', 'mobile-motion',
    'match-player-filter-ui', 'court-occupancy-ui',
    'treasure-shop-api', 'treasure-shop-ui', 'reward-schedule-api', 'red-packet-ui', 'avatar-frames-api', 'frame-box-ui', 'frame-backpack-ui', 'frame-draw-show-ui', 'talismans-api', 'talismans-ui', 'talisman-cast-ui', 'pets-api', 'pet-raid-api', 'pet-raid-ui', 'pet-raid-xmas-ui', 'pet-duel-api', 'pet-cup-api', 'pet-guard-recovery-api', 'pet-heal-api', 'pet-win-cap-api', 'pet-manual-battle-api', 'pet-launch-gifts-api', 'gift-pet-models', 'axolotl-model', 'shanhai-models', 'myth-models', 'spirit-models', 'chibi-models', 'moon-models', 'kunlun-models', 'spirit-skills', 'puni-model', 'pet-model-gzip', 'pets-ui', 'desk-pet-ui', 'pet-battle-ui', 'pet-skills-ui', 'pet-practice-ui', 'new-feature-tour-ui', 'pet-garden-ui', 'pet-garden-api', 'automatic-coins-api', 'cancelled-signups-api', 'booking-cancel-api', 'guest-levels-ui', 'fee-transfers-ui', 'points-next-api', 'friend-signup-api', 'friend-to-member-api', 'tester-member-management-api', 'chinese-username-api', 'no-show-api', 'admin-simulation-api', 'admin-simulation-ui', 'notification-prompt-ui', 'notification-incentive-ui', 'push-enable-client',
    'points-attendance-api', 'points-attendance-ui', 'tournament-api', 'tournament-ui', 'maintenance-read-cost', 'scheduling-modes-ui', 'live-court-order-ui', 'guest-manager-ui', 'home-today-ui', 'pull-refresh-ui', 'home-fees-reminders-ui', 'home-arrival-ui', 'bounty-ui', 'compact-sections-ui', 'mvp-only-ui', 'home-live-matches-ui', 'season-points-review-api', 'profile-permissions-api', 'profile-permissions-ui', 'simple-forms-ui', 'photo-rights-api', 'score-reminder-ui', 'install-theme-api', 'live-play-api', 'live-winner-api',


    'match-formats-api', 'match-scoring-api', 'point-grants-api', 'all-ranked-api', 'award-voting-api',

    'event-date-repair-api', 'settlement-api', 'requested-thursday-split-api',
    'write-retry-api', 'club-read-api', 'club-read-shared-api', 'club-parts-api', 'requested-event-merge-api',
    'trial-cleanup-api', 'push-api', 'pet-attack-notifications-api', 'pet-attack-notifications-ui', 'pet-replay-loading-ui', 'fee-reminder-sweep-api', 'bounty-reminder-sweep-api', 'live-score-api', 'auth-business.integration', 'garden-handoff-api',
  ];
  for (const suite of suites) run([`tests/${suite}.mjs`]);
}

