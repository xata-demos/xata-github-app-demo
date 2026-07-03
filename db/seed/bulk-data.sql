-- Optional production-shaped KB data. Re-runnable; leaves canonical demo rows.
-- scale=1 creates 2,000 extra users and 1,000 generated articles.

\set users    (2000 * :scale)
\set articles (1000 * :scale)

begin;

delete from path_permissions where path_prefix = '/generated';
delete from kb_articles where slug like 'generated-%';
delete from global_permissions where user_id in (select id from users where email like 'generated%@example.com');
delete from user_groups where user_id in (select id from users where email like 'generated%@example.com');
delete from users where email like 'generated%@example.com';

insert into users (id, email, full_name, title, persona)
select md5('kb-user-' || i)::uuid,
       'generated' || i || '@example.com',
       'Generated User ' || i,
       case when i % 7 = 0 then 'Manager' when i % 5 = 0 then 'Content editor' else 'Team member' end,
       case when i % 7 = 0 then 'leadership' when i % 5 = 0 then 'contributor' else 'team' end
from generate_series(1, :users) i;

insert into user_groups (user_id, group_id)
select md5('kb-user-' || i)::uuid, g.id
from generate_series(1, :users) i
join groups g on g.key = 'everyone';

insert into user_groups (user_id, group_id)
select md5('kb-user-' || i)::uuid, g.id
from generate_series(1, :users) i
join groups g on g.key = 'team';

insert into user_groups (user_id, group_id)
select md5('kb-user-' || i)::uuid, g.id
from generate_series(1, :users) i
join groups g on g.key = 'leadership'
where i % 7 = 0;

insert into user_groups (user_id, group_id)
select md5('kb-user-' || i)::uuid, g.id
from generate_series(1, :users) i
join groups g on g.key = 'content'
where i % 5 = 0;

insert into kb_articles (id, slug, path, title, summary, body, category, created_by, updated_at)
select md5('kb-article-' || a)::uuid,
       'generated-' || a,
       '/generated/article-' || a,
       'Generated KB article #' || a,
       'Production-shaped knowledge-base entry for branch testing.',
       repeat('## Section ' || a || E'\n\nThis is realistic markdown-like KB content for access testing.\n\n', 12),
       (array['Internal','Public','Leadership','General'])[1 + a % 4],
       '00000000-0000-4000-8000-000000000101',
       now() - (a || ' minutes')::interval
from generate_series(1, :articles) a;

insert into path_permissions (group_id, path_prefix, permission_key)
select id, '/generated', 'article:read'
from groups
where key in ('team', 'content', 'leadership');

insert into path_permissions (group_id, path_prefix, permission_key)
select id, '/generated', 'article:update'
from groups
where key in ('content', 'leadership');

commit;

analyze;

select (select count(*) from users) as users,
       (select count(*) from kb_articles) as articles,
       (select count(*) from path_permissions) as path_rules,
       pg_size_pretty(pg_database_size(current_database())) as database_size;
