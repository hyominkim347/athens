create table chat_messages (
    id uuid primary key default gen_random_uuid(),
    crew_id uuid not null references crews(id) on delete cascade,
    role text not null check (role in ('user', 'assistant')),
    content text not null default '',
    actions jsonb,
    created_at timestamptz not null default now()
);

create index idx_chat_messages_crew_id on chat_messages(crew_id);

alter table chat_messages enable row level security;
