import {sqliteTable,text,integer,uniqueIndex,index} from 'drizzle-orm/sqlite-core';
const payload=()=>text('payload').notNull();
export const commits=sqliteTable('commits',{revision:integer('revision').primaryKey(),key:text('key').notNull().unique(),at:integer('at').notNull()});
// Server-only change feed, populated by migration 0016 triggers in each business transaction.
export const clubChanges=sqliteTable('club_changes',{seq:integer('seq').primaryKey({autoIncrement:true}),tableName:text('table_name').notNull(),rowId:text('row_id').notNull(),payload:text('payload')});
export const settings=sqliteTable('settings',{id:text('id').primaryKey(),payload:payload()});
export const accounts=sqliteTable('accounts',{id:text('id').primaryKey(),email:text('email').notNull(),role:text('role').notNull(),playerId:text('player_id').notNull(),payload:payload()});
export const players=sqliteTable('players',{id:text('id').primaryKey(),ownerId:text('owner_id').notNull(),payload:payload()});
export const events=sqliteTable('events',{id:text('id').primaryKey(),payload:payload()});
export const bookings=sqliteTable('bookings',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),payload:payload()});
export const registrations=sqliteTable('registrations',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),playerId:text('player_id').notNull().references(()=>players.id),payload:payload()},t=>[uniqueIndex('registration_event_player').on(t.eventId,t.playerId)]);
export const attendance=sqliteTable('attendance',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),playerId:text('player_id').notNull().references(()=>players.id),payload:payload()});
export const rounds=sqliteTable('rounds',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),payload:payload()});
export const matches=sqliteTable('matches',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),roundId:text('round_id').notNull().references(()=>rounds.id),payload:payload()});
export const costs=sqliteTable('costs',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),payload:payload()});
export const settlements=sqliteTable('settlements',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),version:integer('version').notNull(),payload:payload()},t=>[uniqueIndex('settlement_event_version').on(t.eventId,t.version)]);
export const payments=sqliteTable('payments',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id),playerId:text('player_id').notNull().references(()=>players.id),payload:payload()});
export const seasons=sqliteTable('seasons',{id:text('id').primaryKey(),payload:payload()});
export const audits=sqliteTable('audits',{id:text('id').primaryKey(),payload:payload()});
export const ratingChanges=sqliteTable('ratingChanges',{id:text('id').primaryKey(),payload:payload()});
export const challenges=sqliteTable('challenges',{id:text('id').primaryKey(),payload:payload()});
export const tagVotes=sqliteTable('tagVotes',{id:text('id').primaryKey(),payload:payload()});
export const awardVotes=sqliteTable('awardVotes',{id:text('id').primaryKey(),payload:payload()});
export const photos=sqliteTable('photos',{id:text('id').primaryKey(),payload:payload()});
export const treasureProducts=sqliteTable('treasureProducts',{id:text('id').primaryKey(),payload:payload()});
export const treasureOrders=sqliteTable('treasureOrders',{id:text('id').primaryKey(),playerId:text('player_id').notNull().references(()=>players.id),productId:text('product_id').notNull().references(()=>treasureProducts.id),accountId:text('account_id').notNull().references(()=>accounts.id),requestId:text('request_id').notNull(),payload:payload()},t=>[uniqueIndex('treasure_orders_account_request').on(t.accountId,t.requestId),index('treasure_orders_player').on(t.playerId)]);
export const treasureLedger=sqliteTable('treasureLedger',{id:text('id').primaryKey(),playerId:text('player_id').notNull().references(()=>players.id),actor:text('actor').notNull().references(()=>accounts.id),requestId:text('request_id').notNull(),payload:payload()},t=>[uniqueIndex('treasure_ledger_actor_request').on(t.actor,t.requestId),index('treasure_ledger_player').on(t.playerId)]);
export const treasureRewardClaims=sqliteTable('treasureRewardClaims',{id:text('id').primaryKey(),playerId:text('player_id').notNull().references(()=>players.id),eventId:text('event_id').notNull().references(()=>events.id),payload:payload()},t=>[index('treasure_reward_claims_player').on(t.playerId),index('treasure_reward_claims_event').on(t.eventId)]);
export const passwordCredentials=sqliteTable('password_credentials',{id:text('id').primaryKey().references(()=>accounts.id),username:text('username').notNull().unique(),salt:text('salt').notNull(),hash:text('hash').notNull(),created:integer('created').notNull(),usernameChangedAt:integer('username_changed_at')});
export const authSessions=sqliteTable('auth_sessions',{id:text('id').primaryKey(),userId:text('user_id').notNull().references(()=>accounts.id),expires:integer('expires').notNull()});
export const authRateLimits=sqliteTable('auth_rate_limits',{id:text('id').primaryKey(),count:integer('count').notNull(),expires:integer('expires').notNull()},table=>[index('auth_rate_limits_expires').on(table.expires)]);
export const pushSubscriptions=sqliteTable('push_subscriptions',{id:text('id').primaryKey(),accountId:text('account_id').notNull().references(()=>accounts.id,{onDelete:'cascade'}),payload:payload(),createdAt:integer('created_at').notNull()},t=>[index('push_subscriptions_account').on(t.accountId)]);
export const pushJobs=sqliteTable('push_jobs',{id:text('id').primaryKey(),eventId:text('event_id').notNull().references(()=>events.id,{onDelete:'cascade'}),requestKey:text('request_key').notNull(),createdAt:integer('created_at').notNull(),message:text('message')},t=>[index('push_jobs_created').on(t.createdAt)]);
export const reminderInbox=sqliteTable('reminder_inbox',{id:text('id').primaryKey(),accountId:text('account_id').notNull().references(()=>accounts.id,{onDelete:'cascade'}),eventId:text('event_id').notNull().references(()=>events.id,{onDelete:'cascade'}),kind:text('kind').notNull(),payload:payload(),createdAt:integer('created_at').notNull(),readAt:integer('read_at')},t=>[index('reminder_inbox_account_created').on(t.accountId,t.createdAt)]);
export const petAttackInbox=sqliteTable('pet_attack_inbox',{
 id:text('id').primaryKey(),accountId:text('account_id').notNull().references(()=>accounts.id,{onDelete:'cascade'}),
 playerId:text('player_id').notNull().references(()=>players.id,{onDelete:'cascade'}),
 payload:payload(),createdAt:integer('created_at').notNull(),readAt:integer('read_at')
},t=>[index('pet_attack_inbox_recipient').on(t.accountId,t.playerId,t.createdAt,t.id),index('pet_attack_inbox_created').on(t.createdAt)]);
export const reminderSettings=sqliteTable('reminder_settings',{accountId:text('account_id').primaryKey().references(()=>accounts.id,{onDelete:'cascade'}),payload:payload()});
export const pushDeliveries=sqliteTable('push_deliveries',{id:text('id').primaryKey(),jobId:text('job_id').notNull().references(()=>pushJobs.id,{onDelete:'cascade'}),subscriptionId:text('subscription_id').notNull().references(()=>pushSubscriptions.id,{onDelete:'cascade'}),state:text('state').notNull().default('pending'),attempts:integer('attempts').notNull().default(0),nextAt:integer('next_at').notNull(),leaseUntil:integer('lease_until').notNull().default(0)},t=>[index('push_deliveries_pending').on(t.state,t.nextAt)]);

// Private credential archive for the three recoverable trial account removals.
export const trialCredentialArchive=sqliteTable('trial_credential_archive',{id:text('id').primaryKey(),payload:payload()});

// Immutable acknowledgement evidence deliberately survives account retirement.
export const accountNoticeReceipts=sqliteTable('accountNoticeReceipts',{id:text('id').primaryKey(),accountId:text('account_id').notNull(),noticeVersion:text('notice_version').notNull(),contentHash:text('content_hash').notNull(),payload:payload()},t=>[uniqueIndex('account_notice_version_hash').on(t.accountId,t.noticeVersion,t.contentHash)]);

// Opaque browser receipts bind later notification-permission reports to a device.
export const notificationDevices=sqliteTable('notification_devices',{id:text('id').primaryKey(),accountId:text('account_id').notNull().references(()=>accounts.id,{onDelete:'cascade'}),subscriptionId:text('subscription_id').notNull(),phoneEligible:integer('phone_eligible').notNull().default(0),active:integer('active').notNull().default(1),createdAt:integer('created_at').notNull()},t=>[uniqueIndex('notification_devices_account_subscription').on(t.accountId,t.subscriptionId)]);
/** Live referee scores (drizzle/0017_live_scores.sql, docs/LIVE_SCORING.md). */
export const liveScores=sqliteTable('live_scores',{matchId:text('match_id').primaryKey(),eventId:text('event_id').notNull(),payload:payload(),version:integer('version').notNull(),updatedAt:integer('updated_at').notNull()},t=>[index('live_scores_event').on(t.eventId)]);
