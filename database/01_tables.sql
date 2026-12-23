create table public.equipment (
    id serial primary key,
    name varchar(150) not null unique check(length(trim(name)) >= 3),
    inventory_number varchar(50) not null unique check(trim(inventory_number) <> ''),
    model varchar(100),
    location varchar(150) not null check(trim(location) <> ''),
    created_at timestamptz not null default now()
);

create table auth.users (
    id serial primary key,
    name text not null check(length(trim(name)) >= 2),
    login text not null unique check(login ~ '^[a-z0-9._@+-]{3,150}$'),
    pass_hash text not null,
    role text not null default 'app_user' check(role in ('app_user','app_worker','app_admin')),
    created_at timestamptz not null default now()
);

create table public.priorities (
    id serial primary key,
    name varchar(64) not null unique check(length(trim(name)) >= 2),
    rank integer not null unique check(rank between 1 and 100)
);

create table public.requests (
    request_number varchar(24) not null unique constraint number_format check(request_number ~ '^TS-[0-9]{3,16}$'),
    id serial primary key,
    equipment_id int not null references public.equipment(id),
    user_id int not null references auth.users(id),
    worker_id int references auth.users(id),
    title varchar(150) not null check(length(trim(title)) >= 3),
    description varchar(3000) not null default '',
    priority_id integer not null references public.priorities(id),
    status text not null default 'new' check(status in
        ('new','assigned','in_progress','pending_confirmation','completed','cancelled')),
    audio bytea check(octet_length(audio) between 1 and 3145728),
    audio_type text check(audio_type in ('audio/webm','audio/ogg','audio/mp4')),
    has_audio boolean generated always as (audio is not null) stored,
    created_at timestamptz not null default now(),
    completed_at timestamptz,
    revision int not null default 1,
    check((audio is null) = (audio_type is null)),
    check(audio is not null or length(trim(description)) > 0),
    check((status='completed') = (completed_at is not null)),
    check(status='cancelled' or (status='new') = (worker_id is null))
);
create index on public.requests(user_id);
create index on public.requests(worker_id);
create index on public.requests(equipment_id);
create index on public.requests(priority_id);
