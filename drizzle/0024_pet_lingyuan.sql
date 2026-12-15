CREATE TABLE pet_lingyuan (
 player_id TEXT PRIMARY KEY NOT NULL REFERENCES players(id),
 payload TEXT NOT NULL
);
