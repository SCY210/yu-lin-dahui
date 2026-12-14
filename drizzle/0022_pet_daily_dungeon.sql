CREATE TABLE pet_daily_dungeon (
 player_id TEXT PRIMARY KEY NOT NULL REFERENCES players(id),
 payload TEXT NOT NULL
);
