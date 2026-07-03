import { getSql, type SqlClient } from "@/db/client";

export const ARTICLE_PERMISSIONS = [
  "article:read",
  "article:update",
] as const;

export const GLOBAL_PERMISSIONS = [
  "kb:admin",
  "kb:manage_users",
  "kb:manage_permissions",
] as const;

export const KB_SECTIONS = [
  { pathPrefix: "/public", label: "Public" },
  { pathPrefix: "/internal", label: "Internal" },
  { pathPrefix: "/leadership", label: "Leadership" },
] as const;

export const ACCESS_LEVELS = ["none", "view", "edit"] as const;

export type ArticlePermission = (typeof ARTICLE_PERMISSIONS)[number];
export type GlobalPermission = (typeof GLOBAL_PERMISSIONS)[number];
export type KbSection = (typeof KB_SECTIONS)[number];
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export type DemoUser = {
  id: string;
  email: string;
  fullName: string;
  title: string;
  persona: string;
  groups: string[];
  globalPermissions: string[];
};

export type KbGroup = {
  id: string;
  key: string;
  name: string;
  description: string;
};

export type ArticleAccess = {
  read: boolean;
  update: boolean;
};

export type KbArticle = {
  id: string;
  slug: string;
  path: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  updatedAt: string;
  createdByEmail: string | null;
  access: ArticleAccess;
};

export type PathPermissionMatrixRow = {
  groupId: string;
  groupKey: string;
  groupName: string;
  pathPrefix: string;
  pathLabel: string;
  accessLevel: AccessLevel;
};

export type UserSectionAccessRow = {
  userEmail: string;
  fullName: string;
  sectionPrefix: string;
  sectionLabel: string;
  groups: string[];
  isAdmin: boolean;
  sectionArticleCount: number;
  articleCount: number;
  read: boolean;
  update: boolean;
};

type ArticleRow = Omit<KbArticle, "access">;

export function isArticlePermission(value: string): value is ArticlePermission {
  return (ARTICLE_PERMISSIONS as readonly string[]).includes(value);
}

export function isGlobalPermission(value: string): value is GlobalPermission {
  return (GLOBAL_PERMISSIONS as readonly string[]).includes(value);
}

export function isAccessLevel(value: string): value is AccessLevel {
  return (ACCESS_LEVELS as readonly string[]).includes(value);
}

function permissionsForAccessLevel(level: AccessLevel): ArticlePermission[] {
  if (level === "edit") {
    return ["article:read", "article:update"];
  }
  if (level === "view") {
    return ["article:read"];
  }
  return [];
}

function accessLevelForPermissions(permissions: Set<ArticlePermission>): AccessLevel {
  if (permissions.has("article:update")) {
    return "edit";
  }
  if (permissions.has("article:read")) {
    return "view";
  }
  return "none";
}

export function normalizePath(value: string, fallback = "/internal"): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/.-]+/g, "-")
    .replace(/\/+/g, "/")
    .replace(/\/$/g, "");
  const withSlash = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  return withSlash === "/" ? fallback : withSlash;
}

export function pathSegment(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "article"
  );
}

export function articlePath(pathPrefix: string, segment: string, title: string): string {
  const prefix = normalizePath(pathPrefix || "/internal");
  const slug = pathSegment(segment || title);
  return `${prefix}/${slug}`;
}

export function sectionPrefixForPath(path: string): string {
  const normalized = normalizePath(path);
  const section = [...KB_SECTIONS]
    .sort((a, b) => b.pathPrefix.length - a.pathPrefix.length)
    .find(
      (candidate) =>
        normalized === candidate.pathPrefix ||
        normalized.startsWith(`${candidate.pathPrefix}/`),
    );
  return section?.pathPrefix ?? "/internal";
}

export async function listGroups(sqlClient?: SqlClient): Promise<KbGroup[]> {
  const sql = sqlClient ?? getSql();
  return sql<KbGroup[]>`
    select id, key, name, description
    from groups
    order by
      case key
        when 'everyone' then 1
        when 'team' then 2
        when 'content' then 3
        when 'leadership' then 4
        else 6
      end,
      name
  `;
}

export async function listDemoUsers(sqlClient?: SqlClient): Promise<DemoUser[]> {
  const sql = sqlClient ?? getSql();
  const rows = await sql<
    {
      id: string;
      email: string;
      fullName: string;
      title: string;
      persona: string;
      groups: string[];
      globalPermissions: string[];
    }[]
  >`
    select u.id,
           u.email,
           u.full_name as "fullName",
           u.title,
           u.persona,
           coalesce(array_agg(distinct g.key) filter (where g.key is not null), '{}') as groups,
           coalesce(array_agg(distinct gp.permission_key) filter (where gp.permission_key is not null), '{}') as "globalPermissions"
    from users u
    left join user_groups ug on ug.user_id = u.id
    left join groups g on g.id = ug.group_id
    left join global_permissions gp on gp.user_id = u.id
    group by u.id
    order by
      case u.persona
        when 'admin' then 1
        when 'leadership' then 2
        when 'contributor' then 3
        else 4
      end,
      u.full_name
  `;
  return rows;
}

export async function getUserByEmail(
  email: string,
  sqlClient?: SqlClient,
): Promise<DemoUser | null> {
  const users = await listDemoUsers(sqlClient);
  return users.find((u) => u.email === email) ?? null;
}

export async function hasGlobalPermission(
  userEmail: string,
  permission: GlobalPermission,
  sqlClient?: SqlClient,
): Promise<boolean> {
  const sql = sqlClient ?? getSql();
  const [row] = await sql<{ allowed: boolean }[]>`
    select exists (
      select 1
      from users u
      join global_permissions gp on gp.user_id = u.id
      where u.email = ${userEmail}
        and gp.permission_key = ${permission}
    ) as allowed
  `;
  return row.allowed;
}

export async function isAdmin(
  userEmail: string,
  sqlClient?: SqlClient,
): Promise<boolean> {
  return hasGlobalPermission(userEmail, "kb:admin", sqlClient);
}

export async function canCreateArticle(userEmail: string): Promise<boolean> {
  const sql = getSql();
  if (await isAdmin(userEmail, sql)) {
    return true;
  }
  const [row] = await sql<{ allowed: boolean }[]>`
    select exists (
      select 1
      from users u
      join user_groups ug on ug.user_id = u.id
      join path_permissions pp on pp.group_id = ug.group_id
      where u.email = ${userEmail}
        and pp.permission_key = 'article:update'
    ) as allowed
  `;
  return row.allowed;
}

export async function canManageKb(userEmail: string): Promise<boolean> {
  return (
    (await hasGlobalPermission(userEmail, "kb:admin")) ||
    (await hasGlobalPermission(userEmail, "kb:manage_permissions"))
  );
}

export async function articlePermissionsFor(
  userEmail: string,
  articleId: string,
  sqlClient?: SqlClient,
): Promise<Set<ArticlePermission>> {
  const sql = sqlClient ?? getSql();
  if (await isAdmin(userEmail, sql)) {
    return new Set(ARTICLE_PERMISSIONS);
  }
  const rows = await sql<{ permissionKey: ArticlePermission }[]>`
    with actor as (
      select id from users where email = ${userEmail}
    ), actor_groups as (
      select group_id from user_groups where user_id = (select id from actor)
    )
    select distinct pp.permission_key as "permissionKey"
    from kb_articles a
    join path_permissions pp
      on a.path = pp.path_prefix
      or a.path like pp.path_prefix || '/%'
    where a.id = ${articleId}
      and pp.group_id in (select group_id from actor_groups)
  `;
  return new Set(rows.map((r) => r.permissionKey));
}

export async function canAccessArticle(
  userEmail: string,
  articleSlug: string,
  permission: ArticlePermission,
  sqlClient?: SqlClient,
): Promise<boolean> {
  const sql = sqlClient ?? getSql();
  const [article] = await sql<{ id: string }[]>`
    select id from kb_articles where slug = ${articleSlug}
  `;
  if (!article) {
    await audit(userEmail, articleSlug, permission, false, sql);
    return false;
  }
  const permissions = await articlePermissionsFor(userEmail, article.id, sql);
  const allowed = permissions.has(permission);
  await audit(userEmail, articleSlug, permission, allowed, sql);
  return allowed;
}

export async function listVisibleArticles(userEmail: string): Promise<KbArticle[]> {
  const sql = getSql();
  const rows = await sql<
    (ArticleRow & {
      read: boolean;
      update: boolean;
    })[]
  >`
    with actor as (
      select u.id,
             exists (
               select 1
               from global_permissions gp
               where gp.user_id = u.id
                 and gp.permission_key = 'kb:admin'
             ) as is_admin
      from users u
      where u.email = ${userEmail}
    ), actor_groups as (
      select ug.group_id
      from user_groups ug
      join actor on actor.id = ug.user_id
    )
    select a.id,
           a.slug,
           a.path,
           a.title,
           a.summary,
           a.body,
           a.category,
           a.updated_at::text as "updatedAt",
           creator.email as "createdByEmail",
           (
             (select is_admin from actor)
             or coalesce(bool_or(pp.permission_key = 'article:read'), false)
           ) as read,
           (
             (select is_admin from actor)
             or coalesce(bool_or(pp.permission_key = 'article:update'), false)
           ) as update
    from kb_articles a
    left join users creator on creator.id = a.created_by
    left join path_permissions pp
      on (
        a.path = pp.path_prefix
        or a.path like pp.path_prefix || '/%'
      )
      and pp.group_id in (select group_id from actor_groups)
    group by a.id, creator.email
    having (
      (select is_admin from actor)
      or coalesce(bool_or(pp.permission_key = 'article:read'), false)
    )
    order by a.path, a.title
  `;
  return rows.map(({ read, update, ...article }) => ({
    ...article,
    access: { read, update },
  }));
}

export async function getVisibleArticleByPath(
  userEmail: string,
  path: string,
): Promise<KbArticle | null> {
  const article = (await listVisibleArticles(userEmail)).find(
    (candidate) => candidate.path === normalizePath(path),
  );
  return article ?? null;
}

export async function listAllArticlesForAdmin(
  userEmail: string,
): Promise<KbArticle[]> {
  if (!(await canManageKb(userEmail))) {
    return [];
  }
  return listVisibleArticles(userEmail);
}

export async function createArticleAs(
  userEmail: string,
  input: {
    title: string;
    summary: string;
    body: string;
    category: string;
    path: string;
  },
): Promise<{ ok: true; slug: string } | { ok: false; missingPermission: string }> {
  const sql = getSql();
  const slug = uniqueSlug(input.title);
  const path = normalizePath(input.path, `/internal/${pathSegment(input.title)}`);
  if (!(await canEditPath(userEmail, path, sql))) {
    return { ok: false, missingPermission: "space:edit" };
  }
  const [row] = await sql<{ slug: string }[]>`
    insert into kb_articles (slug, path, title, summary, body, category, created_by)
    values (
      ${slug},
      ${path},
      ${input.title},
      ${input.summary},
      ${input.body},
      ${input.category || "General"},
      (select id from users where email = ${userEmail})
    )
    returning slug
  `;
  return { ok: true, slug: row.slug };
}

export async function updateArticleAs(
  userEmail: string,
  slug: string,
  input: {
    title: string;
    summary: string;
    body: string;
    category: string;
    path: string;
  },
): Promise<{ ok: true } | { ok: false; missingPermission: string }> {
  if (!(await canAccessArticle(userEmail, slug, "article:update"))) {
    return { ok: false, missingPermission: "article:update" };
  }
  const sql = getSql();
  const path = normalizePath(input.path, `/internal/${pathSegment(input.title)}`);
  await sql`
    update kb_articles
    set title = ${input.title},
        path = ${path},
        summary = ${input.summary},
        body = ${input.body},
        category = ${input.category || "General"},
        updated_at = now()
    where slug = ${slug}
  `;
  return { ok: true };
}

export async function listPathPermissionMatrix(
  userEmail?: string,
): Promise<PathPermissionMatrixRow[]> {
  if (userEmail && !(await canManageKb(userEmail))) {
    return [];
  }
  const sql = getSql();
  const [groups, grants] = await Promise.all([
    listGroups(sql),
    sql<{ groupId: string; pathPrefix: string; permissionKey: ArticlePermission }[]>`
      select group_id as "groupId",
             path_prefix as "pathPrefix",
             permission_key as "permissionKey"
      from path_permissions
    `,
  ]);
  const grantKeys = new Set(
    grants.map((g) => `${g.groupId}:${g.pathPrefix}:${g.permissionKey}`),
  );
  return KB_SECTIONS.flatMap((section) =>
    groups.map((group) => {
      const permissions = new Set<ArticlePermission>(
        ARTICLE_PERMISSIONS.filter((permission) =>
          grantKeys.has(`${group.id}:${section.pathPrefix}:${permission}`),
        ),
      );
      return {
        groupId: group.id,
        groupKey: group.key,
        groupName: group.name,
        pathPrefix: section.pathPrefix,
        pathLabel: section.label,
        accessLevel: accessLevelForPermissions(permissions),
      };
    }),
  );
}

export async function listUserSectionAccess(
  userEmail?: string,
): Promise<UserSectionAccessRow[]> {
  if (userEmail && !(await canManageKb(userEmail))) {
    return [];
  }
  const sql = getSql();
  return sql<UserSectionAccessRow[]>`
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
             exists (
               select 1
               from global_permissions gp
               where gp.user_id = u.id
                 and gp.permission_key = 'kb:admin'
             ) as is_admin
      from users u
    ), actor_groups as (
      select ug.user_id,
             coalesce(array_agg(g.key order by g.key), '{}') as groups
      from user_groups ug
      join groups g on g.id = ug.group_id
      group by ug.user_id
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
    )
    select actors.email as "userEmail",
           actors.full_name as "fullName",
           sections.path_prefix as "sectionPrefix",
           sections.path_label as "sectionLabel",
           coalesce(actor_groups.groups, '{}') as groups,
           actors.is_admin as "isAdmin",
           coalesce(section_articles.article_count, 0) as "sectionArticleCount",
           case
             when actors.is_admin or section_permissions.can_read
             then coalesce(section_articles.article_count, 0)
             else 0
           end as "articleCount",
           (actors.is_admin or section_permissions.can_read) as read,
           (actors.is_admin or section_permissions.can_update) as update
    from actors
    cross join sections
    left join actor_groups on actor_groups.user_id = actors.id
    left join section_articles on section_articles.path_prefix = sections.path_prefix
    left join section_permissions
      on section_permissions.user_id = actors.id
     and section_permissions.path_prefix = sections.path_prefix
    order by
      case actors.persona
        when 'admin' then 1
        when 'leadership' then 2
        when 'contributor' then 3
        else 4
      end,
      actors.full_name,
      sections.sort_order
  `;
}

export async function addUserAsAdmin(
  actorEmail: string,
  input: { email: string; fullName: string; title: string; persona: string },
): Promise<{ ok: true } | { ok: false; missingPermission: string }> {
  if (!(await hasGlobalPermission(actorEmail, "kb:manage_users"))) {
    return { ok: false, missingPermission: "kb:manage_users" };
  }
  const sql = getSql();
  const [user] = await sql<{ id: string }[]>`
    insert into users (email, full_name, title, persona)
    values (${input.email}, ${input.fullName}, ${input.title}, ${input.persona || "team"})
    on conflict (email) do update
      set full_name = excluded.full_name,
          title = excluded.title,
          persona = excluded.persona
    returning id
  `;
  await sql`
    insert into user_groups (user_id, group_id)
    select ${user.id}, id from groups where key = 'everyone'
    on conflict do nothing
  `;
  return { ok: true };
}

export async function setGlobalPermissionAsAdmin(
  actorEmail: string,
  userId: string,
  permission: string,
  enabled: boolean,
): Promise<{ ok: true } | { ok: false; missingPermission: string }> {
  if (!(await canManageKb(actorEmail))) {
    return { ok: false, missingPermission: "kb:manage_permissions" };
  }
  if (!isGlobalPermission(permission)) {
    return { ok: true };
  }
  const sql = getSql();
  if (enabled) {
    await sql`
      insert into global_permissions (user_id, permission_key)
      values (${userId}, ${permission})
      on conflict do nothing
    `;
  } else {
    await sql`
      delete from global_permissions
      where user_id = ${userId} and permission_key = ${permission}
    `;
  }
  return { ok: true };
}

export async function setGroupMembershipAsAdmin(
  actorEmail: string,
  userId: string,
  groupId: string,
  enabled: boolean,
): Promise<{ ok: true } | { ok: false; missingPermission: string }> {
  if (!(await hasGlobalPermission(actorEmail, "kb:manage_users"))) {
    return { ok: false, missingPermission: "kb:manage_users" };
  }
  const sql = getSql();
  if (enabled) {
    await sql`
      insert into user_groups (user_id, group_id)
      values (${userId}, ${groupId})
      on conflict do nothing
    `;
  } else {
    await sql`
      delete from user_groups
      where user_id = ${userId} and group_id = ${groupId}
    `;
  }
  return { ok: true };
}

export async function setPathAccessLevelAsAdmin(
  actorEmail: string,
  groupId: string,
  pathPrefix: string,
  accessLevel: string,
): Promise<{ ok: true } | { ok: false; missingPermission: string }> {
  if (!(await canManageKb(actorEmail))) {
    return { ok: false, missingPermission: "kb:manage_permissions" };
  }
  if (!isAccessLevel(accessLevel)) {
    return { ok: true };
  }
  const sql = getSql();
  const prefix = normalizePath(pathPrefix);
  await sql`
    delete from path_permissions
    where group_id = ${groupId}
      and path_prefix = ${prefix}
  `;
  for (const permission of permissionsForAccessLevel(accessLevel)) {
    await sql`
      insert into path_permissions (group_id, path_prefix, permission_key)
      values (${groupId}, ${prefix}, ${permission})
      on conflict do nothing
    `;
  }
  return { ok: true };
}

async function canEditPath(
  userEmail: string,
  path: string,
  sql: SqlClient,
): Promise<boolean> {
  if (await isAdmin(userEmail, sql)) {
    return true;
  }
  const normalized = normalizePath(path);
  const [row] = await sql<{ allowed: boolean }[]>`
    select exists (
      select 1
      from users u
      join user_groups ug on ug.user_id = u.id
      join path_permissions pp on pp.group_id = ug.group_id
      where u.email = ${userEmail}
        and pp.permission_key = 'article:update'
        and (
          ${normalized} = pp.path_prefix
          or ${normalized} like pp.path_prefix || '/%'
        )
    ) as allowed
  `;
  return row.allowed;
}

async function audit(
  userEmail: string,
  articleSlug: string,
  permission: string,
  allowed: boolean,
  sql: SqlClient,
): Promise<void> {
  try {
    await sql`
      insert into access_audit_log (user_email, article_slug, permission_key, allowed)
      values (${userEmail}, ${articleSlug}, ${permission}, ${allowed})
    `;
  } catch {
    // Permission checks must not fail because the demo audit write failed.
  }
}

function uniqueSlug(value: string): string {
  return `${pathSegment(value)}-${Date.now().toString(36)}`;
}
