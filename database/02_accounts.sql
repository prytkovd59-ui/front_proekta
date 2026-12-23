-- PostgREST проверяет подпись и срок токена. Права читаем из БД при каждом запросе.
create function auth.uid() returns integer language sql stable as $$
    select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::integer
$$;

create function auth.kind() returns text language sql stable security definer
set search_path = pg_catalog, auth as $$
    select role from auth.users where id=auth.uid()
$$;

create function auth.b64(data bytea) returns text language sql immutable as $$
    select translate(encode(data,'base64'), E'+/=\n', '-_')
$$;

create function public.login(username text, password text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, auth as $$
declare
    u auth.users;
    payload text;
    signature text;
begin
    select * into u from auth.users a where a.login=lower(trim($1));
    if u.id is null or $2 is null or octet_length($2)>72 or
       auth.crypt($2,u.pass_hash) is distinct from u.pass_hash then
        raise sqlstate 'PT401' using message='Проверьте логин и пароль';
    end if;
    payload := auth.b64(convert_to('{"alg":"HS256","typ":"JWT"}','UTF8')) || '.' ||
        auth.b64(convert_to(jsonb_build_object('role',u.role,'roleName',shobj_description(u.role::regrole,'pg_authid'),
            'name',u.name,'login',u.login,'isAdmin',u.role='app_admin','sub',u.id::text,
            'exp',floor(extract(epoch from now()))::bigint+28800)::text,'UTF8'));
    signature := auth.b64(auth.hmac(payload,(select secret from auth.settings),'sha256'));
    return jsonb_build_object('token',payload || '.' || signature);
end $$;

create function public.register(name text,username text,password text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, auth as $$
begin
    if length($3)<8 or octet_length($3)>72 or $3 is null then
        raise exception 'Пароль должен содержать от 8 символов и занимать до 72 байт';
    end if;
    insert into auth.users(name,login,pass_hash)
    values(trim($1),lower(trim($2)),auth.crypt($3,auth.gen_salt('bf',11)));
    return public.login($2,$3);
exception when unique_violation then
    raise exception 'Этот логин уже зарегистрирован';
end $$;

create function public.me() returns jsonb language sql stable security definer
set search_path = pg_catalog, auth as $$
    select coalesce((
        select jsonb_build_object('id',id,'name',name,'login',login,'role',role,
            'roleName',shobj_description(role::regrole,'pg_authid'),'isAdmin',role='app_admin')
        from auth.users where id=auth.uid()
    ),'{"role":"anon","isAdmin":false}'::jsonb)
$$;

-- Для отображения имён доступны только коллеги, связанные с видимыми заявками.
create function public.people() returns table(id int,name text,role text,login text)
language sql stable security definer set search_path = pg_catalog, auth as $$
    select u.id,u.name,u.role,case when auth.kind()='app_admin' then u.login end
    from auth.users u
    where auth.kind() in ('app_admin','app_worker') or u.id=auth.uid() or exists
        (select from public.requests r where r.user_id=auth.uid() and r.worker_id=u.id)
    order by u.id
$$;

create function public.change_role(person int, new_role text) returns void
language plpgsql security definer set search_path = pg_catalog, auth as $$
begin
    if auth.kind() is distinct from 'app_admin' or person=auth.uid() then
        raise insufficient_privilege using message='Нельзя изменить эту роль';
    end if;
    perform 1 from auth.users where id=person for update;
    if new_role <> 'app_worker' and exists(select from public.requests where worker_id=person
        and status not in ('completed','cancelled')) then
        raise exception 'Сначала завершите или переназначьте активные работы';
    end if;
    update auth.users set role=new_role where id=person;
end $$;

-- Токен старой роли перестаёт действовать сразу после изменения прав.
create function auth.check_session() returns void language plpgsql stable security definer
set search_path = pg_catalog, auth as $$
declare
    claimed text := nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role';
begin
    if claimed is not null and claimed <> 'anon' and auth.kind() is distinct from claimed then
        raise sqlstate 'PT401' using message='Роль изменилась. Войдите заново.';
    end if;
end $$;

create view public.users_view as
select id,login,name,role,shobj_description(role::regrole,'pg_authid') as role_name
from auth.users where auth.kind()='app_admin';
