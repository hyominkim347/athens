create table organizations (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    plan text not null default 'free',
    api_keys_encrypted jsonb default '{}',
    created_at timestamptz not null default now()
);

create table crews (
    id uuid primary key default gen_random_uuid(),
    org_id uuid not null references organizations(id) on delete cascade,
    name text not null,
    description text default '',
    version int not null default 1,
    process_type text not null default 'sequential',
    flow_json jsonb not null default '{"nodes":[],"edges":[]}',
    status text not null default 'draft',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table crew_executions (
    id uuid primary key default gen_random_uuid(),
    crew_id uuid not null references crews(id) on delete cascade,
    status text not null default 'pending',
    inputs jsonb default '{}',
    outputs jsonb,
    logs jsonb default '[]',
    token_usage int default 0,
    error text,
    started_at timestamptz not null default now(),
    finished_at timestamptz
);

create table tool_configs (
    id uuid primary key default gen_random_uuid(),
    org_id uuid not null references organizations(id) on delete cascade,
    tool_type text not null,
    config_json jsonb default '{}',
    credentials_encrypted text,
    created_at timestamptz not null default now()
);

alter table organizations enable row level security;
alter table crews enable row level security;
alter table crew_executions enable row level security;
alter table tool_configs enable row level security;
