-- Запуск через node backend/setup.mjs. Данные прежней учебной БД не используются.
\set ON_ERROR_STOP on
\getenv jwt_key TS_SECRET
\getenv db_pass TS_PASSWORD
select 'create database service_course encoding ''UTF8'' template template0'
where not exists(select from pg_database where datname='service_course') \gexec
\connect service_course
begin;
-- При совпадении имён установку прервёт PostgreSQL. Ничего не удаляем.
create role anon nologin;
create role app_user nologin;
create role app_worker nologin;
create role app_admin nologin;
comment on role app_user is 'Пользователь';
comment on role app_worker is 'Работник';
comment on role app_admin is 'Администратор';
create role authenticator login noinherit password :'db_pass';
grant anon,app_user,app_worker,app_admin to authenticator;
revoke all on database service_course from public;
grant connect on database service_course to authenticator;
revoke create on schema public from public;

create schema auth;
create extension pgcrypto with schema auth;
alter default privileges revoke execute on functions from public;

create table auth.settings(secret text not null);
insert into auth.settings values (:'jwt_key');
\ir 01_tables.sql
\ir 02_accounts.sql
\ir 03_demo.sql
\ir 04_access.sql
commit;
