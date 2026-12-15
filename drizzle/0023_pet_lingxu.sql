CREATE TABLE pet_lingxu (
 player_id TEXT PRIMARY KEY NOT NULL REFERENCES players(id),
 payload TEXT NOT NULL
);
