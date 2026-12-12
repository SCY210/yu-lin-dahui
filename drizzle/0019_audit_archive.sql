-- 审计归档 (lib/audit-archive.ts): old 灵宠, 机缘阁 and 灵环 audit records move here, out of the club state. No club_changes
-- triggers: the incremental snapshot (lib/incremental-store.ts) never holds this table.
CREATE TABLE `audits_archive` (`id` text PRIMARY KEY NOT NULL, `at` integer NOT NULL, `action` text NOT NULL, `payload` text NOT NULL);
--> statement-breakpoint
CREATE INDEX `audits_archive_at` ON `audits_archive` (`at`);
--> statement-breakpoint
-- 积分变化 (ratingChanges) is rebuilt by every maintenance pass (lib/domain/ranking.ts replayRating) and is no longer loaded
-- or saved (lib/store.ts); its rows stay as they are. Without these triggers its changes no longer reach the snapshot.
DROP TRIGGER IF EXISTS `club_sync_ratingChanges_insert`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `club_sync_ratingChanges_update`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `club_sync_ratingChanges_delete`;
