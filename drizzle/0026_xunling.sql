-- 《寻灵》接羽林大会库（灵宠仓库 lib/gateway-live/schema.sql 加上登录凭据表）。只加不删，网页版不认识这些表也照常运行。

-- 每人的版本。就是最后一次改到这个人的那一版宗门编号（commits.revision）。
-- 由触发器记，所以网页版、定时维护、《寻灵》改的都算；改别人的不动自己的版本。
CREATE TABLE xunling_versions (player_id TEXT PRIMARY KEY NOT NULL, revision INTEGER NOT NULL);
--> statement-breakpoint
CREATE TRIGGER xunling_version_player_insert AFTER INSERT ON players BEGIN
  INSERT INTO xunling_versions(player_id,revision) VALUES(NEW.id,(SELECT COALESCE(MAX(revision),0) FROM commits))
  ON CONFLICT(player_id) DO UPDATE SET revision=excluded.revision;
END;
--> statement-breakpoint
CREATE TRIGGER xunling_version_player_update AFTER UPDATE OF payload ON players WHEN OLD.payload IS NOT NEW.payload BEGIN
  INSERT INTO xunling_versions(player_id,revision) VALUES(NEW.id,(SELECT COALESCE(MAX(revision),0) FROM commits))
  ON CONFLICT(player_id) DO UPDATE SET revision=excluded.revision;
END;
--> statement-breakpoint
CREATE TRIGGER xunling_version_ledger_insert AFTER INSERT ON treasureLedger BEGIN
  INSERT INTO xunling_versions(player_id,revision) VALUES(NEW.player_id,(SELECT COALESCE(MAX(revision),0) FROM commits))
  ON CONFLICT(player_id) DO UPDATE SET revision=excluded.revision;
END;
--> statement-breakpoint
CREATE TRIGGER xunling_version_ledger_update AFTER UPDATE OF payload ON treasureLedger WHEN OLD.payload IS NOT NEW.payload BEGIN
  INSERT INTO xunling_versions(player_id,revision) VALUES(NEW.player_id,(SELECT COALESCE(MAX(revision),0) FROM commits))
  ON CONFLICT(player_id) DO UPDATE SET revision=excluded.revision;
END;
--> statement-breakpoint
-- 《寻灵》自己的每人数据：永久选定的御灵师、召唤保底已经连着几次没出。
CREATE TABLE xunling_players (player_id TEXT PRIMARY KEY NOT NULL, keeper TEXT, dry INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TRIGGER xunling_version_profile_insert AFTER INSERT ON xunling_players BEGIN
  INSERT INTO xunling_versions(player_id,revision) VALUES(NEW.player_id,(SELECT COALESCE(MAX(revision),0) FROM commits))
  ON CONFLICT(player_id) DO UPDATE SET revision=excluded.revision;
END;
--> statement-breakpoint
CREATE TRIGGER xunling_version_profile_update AFTER UPDATE ON xunling_players BEGIN
  INSERT INTO xunling_versions(player_id,revision) VALUES(NEW.player_id,(SELECT COALESCE(MAX(revision),0) FROM commits))
  ON CONFLICT(player_id) DO UPDATE SET revision=excluded.revision;
END;
--> statement-breakpoint
-- 命令的回执。和那次保存在同一个事务里写入；编号与 commits.key 相同。
-- 响应丢了重发，拿回的是第一次的结果；同一编号换了内容会被拒。
CREATE TABLE xunling_receipts (key TEXT PRIMARY KEY NOT NULL, fingerprint TEXT NOT NULL, receipt TEXT NOT NULL, at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX xunling_receipts_at ON xunling_receipts(at);
--> statement-breakpoint
-- 《寻灵》的登录凭据，只存摘要。credential 是当时密码摘要的前 32 位，密码一改就对不上，凭据自动失效。
-- 同一次输入密码发出的会话和续期凭据共用一个 chain，退出时一起删。
CREATE TABLE xunling_sessions (id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, kind TEXT NOT NULL, credential TEXT NOT NULL, chain TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX xunling_sessions_chain ON xunling_sessions(chain);
--> statement-breakpoint
CREATE INDEX xunling_sessions_expires ON xunling_sessions(expires);
