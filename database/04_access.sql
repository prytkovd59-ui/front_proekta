alter table public.requests enable row level security;
alter table public.equipment enable row level security;

alter table public.priorities enable row level security;
create policy read_equipment on public.equipment for select to app_user,app_worker,app_admin using (true);
create policy manage_equipment on public.equipment for all to app_admin using (true) with check (true);
create policy read_priorities on public.priorities for select to app_user,app_worker,app_admin using (true);
create policy manage_priorities on public.priorities for all to app_admin using (true) with check (true);

create policy read_requests on public.requests for select to app_user,app_worker,app_admin
    using (user_id=auth.uid() or auth.kind() in ('app_admin','app_worker'));
create policy add_requests on public.requests for insert to app_user,app_worker,app_admin
    with check (user_id=auth.uid());
create policy update_requests on public.requests for update to app_user,app_worker,app_admin
    using (user_id=auth.uid() or auth.kind() in ('app_admin','app_worker'))
    with check (user_id=auth.uid() or auth.kind() in ('app_admin','app_worker'));
create policy delete_requests on public.requests for delete to app_user,app_worker,app_admin
    using (auth.kind()='app_admin' or (user_id=auth.uid() and status='new'));

-- Колонки заявки и смена статуса редактируются разными действиями.
create function auth.check_request() returns trigger
language plpgsql security definer set search_path = pg_catalog, auth as $$
declare
    actor int := auth.uid();
    kind text := auth.kind();
    author boolean;
    executor boolean;
    edited boolean;
begin
    if actor is null or kind is null then raise insufficient_privilege; end if;
    if tg_op='INSERT' then
        new.user_id := actor;
        new.worker_id := null;
        new.status := 'new';
        new.completed_at := null;
        new.created_at := now();
        new.revision := 1;
        return new;
    end if;
    author := actor=old.user_id;
    executor := kind='app_worker' and actor=old.worker_id;
    new.id := old.id;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    new.completed_at := old.completed_at;
    new.revision := old.revision+1;
    edited := row(new.request_number,new.title,new.equipment_id,new.description,new.priority_id,new.audio,new.audio_type)
        is distinct from row(old.request_number,old.title,old.equipment_id,old.description,old.priority_id,old.audio,old.audio_type);

    if new.worker_id is not distinct from old.worker_id and new.status=old.status then
        if kind='app_admin' or (author and old.status='new') then return new; end if;
    elsif not edited then
        if new.status='assigned' and kind='app_admin' and old.status in ('new','assigned','in_progress') then
            perform 1 from auth.users where id=new.worker_id and role='app_worker' for share;
            if not found then raise exception 'Выберите действующего работника'; end if;
            return new;
        end if;
        if old.status='new' and new.status='in_progress' and kind='app_worker' and new.worker_id=actor then
            perform 1 from auth.users where id=actor and role='app_worker' for share;
            if found then return new; end if;
        end if;
        if new.worker_id is not distinct from old.worker_id then
            if (author or kind='app_admin') and old.status not in ('completed','cancelled')
                and new.status='cancelled' then return new; end if;
            if executor and old.status='assigned' and new.status='in_progress' then return new; end if;
            if executor and old.status='in_progress' and new.status='pending_confirmation' then return new; end if;
            if author and old.status='pending_confirmation' then
                if new.status='in_progress' then return new; end if;
                if new.status='completed' then new.completed_at := now(); return new; end if;
            end if;
        end if;
    end if;
    raise insufficient_privilege using message='Действие недоступно для этой роли или статуса';
end $$;

create trigger validate_request before insert or update on public.requests
for each row execute function auth.check_request();

grant usage on schema public,auth to anon,app_user,app_worker,app_admin;
grant execute on function auth.check_session() to anon,app_user,app_worker,app_admin;
grant execute on function auth.uid(),auth.kind() to app_user,app_worker,app_admin;
grant execute on function public.login(text,text),public.register(text,text,text) to anon;
grant execute on function public.me() to anon;
grant execute on function public.me(),public.people() to app_user,app_worker,app_admin;
grant execute on function public.change_role(int,text) to app_admin;
grant select on public.users_view to app_admin;
grant select,insert,update,delete on public.requests to app_user,app_worker,app_admin;
grant usage on sequence public.requests_id_seq to app_user,app_worker,app_admin;
grant select on public.equipment, public.priorities to app_user,app_worker;
grant select,insert,update,delete on public.equipment, public.priorities to app_admin;
grant usage on sequence public.equipment_id_seq, public.priorities_id_seq to app_admin;
