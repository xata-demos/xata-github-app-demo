-- 0005: move article access to path-based group rules.
--
-- The KB demo should behave like a CMS: articles live under paths, and groups
-- receive view/edit capabilities for path prefixes.

alter table kb_articles add column if not exists path text;

update kb_articles
set path = case slug
    when 'launch-readiness-checklist' then '/internal/launch-readiness-checklist'
    when 'leadership-pricing-notes' then '/leadership/pricing-notes'
    when 'contractor-onboarding-faq' then '/public/contractor-onboarding-faq'
    else '/internal/' || slug
end
where path is null or path = '';

alter table kb_articles alter column path set not null;
create unique index if not exists kb_articles_path_unique on kb_articles (path);

create table if not exists path_permissions (
    group_id       uuid not null references groups(id) on delete cascade,
    path_prefix    text not null,
    permission_key text not null check (permission_key in ('article:read', 'article:update')),
    primary key (group_id, path_prefix, permission_key)
);

drop table if exists article_grants cascade;
