-- 灵宠守家不依附活动，也不创建系统推送任务。账号或守家球友删除时同步清空。
CREATE TABLE pet_attack_inbox (
 id text PRIMARY KEY NOT NULL,
 account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
 payload text NOT NULL,
 created_at integer NOT NULL,
 read_at integer
);
--> statement-breakpoint
CREATE INDEX pet_attack_inbox_recipient ON pet_attack_inbox(account_id,player_id,created_at,id);
--> statement-breakpoint
CREATE INDEX pet_attack_inbox_created ON pet_attack_inbox(created_at);
