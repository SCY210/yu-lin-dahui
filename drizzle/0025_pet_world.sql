CREATE TABLE pet_world (
 player_id TEXT PRIMARY KEY NOT NULL REFERENCES players(id),
 payload TEXT NOT NULL
);
