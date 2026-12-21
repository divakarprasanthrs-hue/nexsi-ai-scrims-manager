-- Relational data model for the NEXIS workspace.
-- This draft is not connected to the browser workspace.
create table profiles (
  id uuid primary key,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table scoring_configurations (
  id uuid primary key default gen_random_uuid(),
  kill_value numeric not null default 1 check (kill_value >= 0),
  placement_values jsonb not null default '[12,9,8,7,6,5,4,3,2,1,0,0]',
  tie_order jsonb not null default '["kp","wins","best"]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tournament_date date not null,
  category text not null,
  logo_path text,
  capacity integer not null default 12 check (capacity > 0),
  planned_matches integer not null check (planned_matches > 0),
  status text not null,
  scoring_id uuid not null references scoring_configurations(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  name text not null,
  normalized_name text not null,
  sort_order integer not null,
  logo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, normalized_name),
  unique (tournament_id, id)
);
create table players (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null,
  team_id uuid not null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tournament_id, team_id) references teams(tournament_id, id) on delete cascade
);
create table matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  match_number integer not null check (match_number > 0),
  match_date date not null,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, match_number),
  unique (tournament_id, id)
);
create table lobby_records (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null,
  match_id uuid not null,
  team_id uuid not null,
  slot integer not null check (slot > 0),
  player_names jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tournament_id, match_id) references matches(tournament_id, id) on delete cascade,
  foreign key (tournament_id, team_id) references teams(tournament_id, id) on delete cascade,
  unique (match_id, slot),
  unique (match_id, team_id)
);
create table screenshot_uploads (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  match_id uuid,
  storage_path text not null,
  extracted_lines jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tournament_id, match_id) references matches(tournament_id, id) on delete cascade
);
create table match_results (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null,
  match_id uuid not null,
  team_id uuid not null,
  placement integer not null check (placement > 0),
  kills integer not null check (kills >= 0),
  bonus numeric not null default 0,
  penalty numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tournament_id, match_id) references matches(tournament_id, id) on delete cascade,
  foreign key (tournament_id, team_id) references teams(tournament_id, id) on delete cascade,
  unique (match_id, team_id),
  unique (match_id, placement)
);
create table player_match_stats (
  id uuid primary key default gen_random_uuid(),
  match_result_id uuid not null references match_results(id) on delete cascade,
  player_name text not null,
  kills integer not null check (kills >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_result_id, player_name)
);
create view tournament_standings as
select t.tournament_id, t.id as team_id, t.name,
       count(r.id) as matches_played, coalesce(sum(r.kills), 0) as kills,
       count(r.id) filter (where r.placement = 1) as wins,
       min(r.placement) as best_placement
from teams t left join match_results r
  on r.tournament_id = t.tournament_id and r.team_id = t.id
group by t.tournament_id, t.id, t.name;
create index players_team_idx on players(tournament_id, team_id);
create index results_tournament_idx on match_results(tournament_id, match_id);
create index uploads_tournament_idx on screenshot_uploads(tournament_id);
