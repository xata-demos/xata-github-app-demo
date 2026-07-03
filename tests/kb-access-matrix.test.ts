import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getSql } from "../src/db/client";
import {
  canAccessArticle,
  isArticlePermission,
  type ArticlePermission,
} from "../src/lib/kb";

type AccessCase = {
  userEmail: string;
  articleSlug: string;
  permission: ArticlePermission;
  expected: boolean;
};

afterAll(async () => {
  await closeDb();
});

async function loadAccessCases(): Promise<AccessCase[]> {
  const sql = getSql();
  return sql<AccessCase[]>`
    with permissions(permission_key) as (
      values ('article:read'::text), ('article:update'::text)
    )
    select u.email as "userEmail",
           a.slug as "articleSlug",
           p.permission_key as permission,
           (
             exists (
               select 1
               from global_permissions gp
               where gp.user_id = u.id
                 and gp.permission_key = 'kb:admin'
             )
             or exists (
               select 1
               from user_groups ug
               join path_permissions pp on pp.group_id = ug.group_id
               where ug.user_id = u.id
                 and pp.permission_key = p.permission_key
                 and (
                   a.path = pp.path_prefix
                   or a.path like pp.path_prefix || '/%'
                 )
             )
           ) as expected
    from users u
    cross join kb_articles a
    cross join permissions p
    order by u.email, a.path, p.permission_key
  `;
}

describe("knowledge-base access matrix", () => {
  it("has branch data to validate", async () => {
    const cases = await loadAccessCases();
    expect(cases.length).toBeGreaterThan(0);
    expect(new Set(cases.map((c) => c.userEmail)).size).toBeGreaterThan(1);
    expect(new Set(cases.map((c) => c.articleSlug)).size).toBeGreaterThan(1);
  });

  it("contains only supported article permissions", async () => {
    const cases = await loadAccessCases();
    for (const c of cases) {
      expect(isArticlePermission(c.permission)).toBe(true);
    }
  });

  it("matches app permission checks to the database rules on this branch", async () => {
    const cases = await loadAccessCases();

    const results = await Promise.all(
      cases.map(async (c) => ({
        ...c,
        actual: await canAccessArticle(c.userEmail, c.articleSlug, c.permission),
      })),
    );

    for (const c of results) {
      expect(
        c.actual,
        `${c.userEmail} ${c.permission} ${c.articleSlug}`,
      ).toBe(c.expected);
    }
  }, 45000);
});
