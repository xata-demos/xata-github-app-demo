-- 0003: rebuild the demo as Rocketry KB.
--
-- This intentionally replaces the earlier RBAC/rocket-project schema. The
-- old demo is discarded; the new demo is a practical knowledge-base manager
-- with data-driven user and article permissions.

create extension if not exists pgcrypto;

drop table if exists access_audit_log cascade;
drop table if exists user_branches cascade;
drop table if exists article_grants cascade;
drop table if exists path_permissions cascade;
drop table if exists kb_articles cascade;
drop table if exists global_permissions cascade;
drop table if exists user_groups cascade;
drop table if exists groups cascade;

drop table if exists audit_log cascade;
drop table if exists documents cascade;
drop table if exists role_assignments cascade;
drop table if exists role_permissions cascade;
drop table if exists permissions cascade;
drop table if exists roles cascade;
drop table if exists memberships cascade;
drop table if exists projects cascade;
drop table if exists organizations cascade;
drop table if exists users cascade;

create table users (
    id         uuid primary key default gen_random_uuid(),
    email      text not null unique,
    full_name  text not null,
    title      text not null default '',
    persona    text not null default 'team',
    created_at timestamptz not null default now()
);

create table groups (
    id          uuid primary key default gen_random_uuid(),
    key         text not null unique,
    name        text not null,
    description text not null default ''
);

create table user_groups (
    user_id  uuid not null references users(id) on delete cascade,
    group_id uuid not null references groups(id) on delete cascade,
    primary key (user_id, group_id)
);

create table global_permissions (
    user_id        uuid not null references users(id) on delete cascade,
    permission_key text not null,
    primary key (user_id, permission_key)
);

create table kb_articles (
    id          uuid primary key default gen_random_uuid(),
    slug        text not null unique,
    path        text not null unique,
    title       text not null,
    summary     text not null default '',
    body        text not null default '',
    category    text not null default 'General',
    created_by  uuid references users(id) on delete set null,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table path_permissions (
    group_id       uuid not null references groups(id) on delete cascade,
    path_prefix    text not null,
    permission_key text not null check (permission_key in ('article:read', 'article:update')),
    primary key (group_id, path_prefix, permission_key)
);

create table access_audit_log (
    id             bigint generated always as identity primary key,
    user_email     text not null,
    article_slug   text,
    permission_key text not null,
    allowed        boolean not null,
    created_at     timestamptz not null default now()
);

create index user_groups_group_idx on user_groups (group_id);
create index global_permissions_permission_idx on global_permissions (permission_key);
create index kb_articles_updated_idx on kb_articles (updated_at desc);
create index kb_articles_path_idx on kb_articles (path);
create index path_permissions_path_idx on path_permissions (path_prefix);
create index access_audit_log_created_idx on access_audit_log (created_at desc);
