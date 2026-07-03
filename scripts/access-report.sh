#!/usr/bin/env bash
# Prints a markdown table of effective user access for the connected database.
# CI uses this to make the PR branch check visible in the pull request comment.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -z "${DATABASE_URL:-}" ] && [ -f "$REPO_ROOT/.env" ]; then
    set -a; . "$REPO_ROOT/.env"; set +a
fi

: "${DATABASE_URL:?Set DATABASE_URL in the environment or in .env}"

echo "| User | Groups | Accessible articles |"
echo "| --- | --- | ---: |"

psql "$DATABASE_URL" --set ON_ERROR_STOP=1 --quiet --no-psqlrc -tA -F $'\t' -c "
with sections(path_prefix, path_label, sort_order) as (
  values
    ('/public'::text, 'Public'::text, 1),
    ('/internal'::text, 'Internal'::text, 2),
    ('/leadership'::text, 'Leadership'::text, 3)
), actors as (
  select u.id,
         u.email,
         u.full_name,
         u.persona,
         coalesce((
           select string_agg(g.key, ', ' order by g.key)
           from user_groups ug
           join groups g on g.id = ug.group_id
           where ug.user_id = u.id
             and g.key <> 'everyone'
         ), 'None') as groups,
         exists (
           select 1
           from global_permissions gp
           where gp.user_id = u.id
             and gp.permission_key = 'kb:admin'
         ) as is_admin
  from users u
), section_articles as (
  select s.path_prefix,
         count(a.id)::int as article_count
  from sections s
  left join kb_articles a
    on a.path = s.path_prefix
    or a.path like s.path_prefix || '/%'
  group by s.path_prefix
), section_permissions as (
  select a.id as user_id,
         s.path_prefix,
         coalesce(bool_or(pp.permission_key = 'article:read'), false) as can_read,
         coalesce(bool_or(pp.permission_key = 'article:update'), false) as can_update
  from actors a
  cross join sections s
  left join user_groups ug on ug.user_id = a.id
  left join path_permissions pp
    on pp.group_id = ug.group_id
   and pp.path_prefix = s.path_prefix
  group by a.id, s.path_prefix
), user_access as (
  select actors.full_name,
         actors.persona,
         actors.groups,
         sum(
           case
             when actors.is_admin or section_permissions.can_read
             then coalesce(section_articles.article_count, 0)
             else 0
           end
         )::int as article_count
  from actors
  cross join sections
  left join section_articles on section_articles.path_prefix = sections.path_prefix
  left join section_permissions
    on section_permissions.user_id = actors.id
   and section_permissions.path_prefix = sections.path_prefix
  group by actors.id, actors.full_name, actors.persona, actors.groups
)
select full_name,
       groups,
       article_count::text
from user_access
order by
  case persona
    when 'admin' then 1
    when 'leadership' then 2
    when 'contributor' then 3
    else 4
  end,
  full_name;
" | while IFS=$'\t' read -r user groups articles; do
    printf '| %s | %s | %s |\n' "$user" "$groups" "$articles"
done
