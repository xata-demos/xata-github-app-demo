-- 0006: keep the demo access model to View/Edit only.

delete from path_permissions where permission_key = 'article:delete';

alter table path_permissions
  drop constraint if exists path_permissions_permission_key_check;

alter table path_permissions
  add constraint path_permissions_permission_key_check
  check (permission_key in ('article:read', 'article:update'));

update kb_articles
set path = regexp_replace(path, '^/handbook', '/internal')
where path = '/handbook' or path like '/handbook/%';

update kb_articles
set path = regexp_replace(path, '^/support', '/internal')
where path = '/support' or path like '/support/%';
