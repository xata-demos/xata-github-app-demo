import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getSql } from "../src/db/client";
import {
  listPathPermissionMatrix,
  listUserSectionAccess,
} from "../src/lib/kb";

afterAll(async () => {
  await closeDb();
});

describe("knowledge-base branch report", () => {
  it("has enough inherited data for a meaningful PR branch check", async () => {
    const sql = getSql();
    const [counts] = await sql<
      {
        users: number;
        groups: number;
        articles: number;
      }[]
    >`
      select
        (select count(*)::int from users) as users,
        (select count(*)::int from groups) as groups,
        (select count(*)::int from kb_articles) as articles
    `;

    expect(counts.users).toBeGreaterThan(1);
    expect(counts.groups).toBeGreaterThan(1);
    expect(counts.articles).toBeGreaterThan(1);
  });

  it("keeps edit grants paired with read grants", async () => {
    const sql = getSql();
    const invalid = await sql<
      { groupId: string; pathPrefix: string }[]
    >`
      select update_rule.group_id as "groupId",
             update_rule.path_prefix as "pathPrefix"
      from path_permissions update_rule
      where update_rule.permission_key = 'article:update'
        and not exists (
          select 1
          from path_permissions read_rule
          where read_rule.group_id = update_rule.group_id
            and read_rule.path_prefix = update_rule.path_prefix
            and read_rule.permission_key = 'article:read'
        )
    `;

    expect(invalid).toEqual([]);
  });

  it("builds the effective user access report from branch data", async () => {
    const [pathMatrix, userAccess] = await Promise.all([
      listPathPermissionMatrix(),
      listUserSectionAccess(),
    ]);

    expect(pathMatrix.length).toBeGreaterThan(0);
    expect(userAccess.length).toBeGreaterThan(0);
    expect(userAccess.some((row) => row.articleCount > 0)).toBe(true);

    for (const row of userAccess) {
      expect(
        row.update ? row.read : true,
        `${row.userEmail} can edit ${row.sectionPrefix} but cannot read it`,
      ).toBe(true);
    }
  });

  it("counts only articles visible to each user in each space", async () => {
    const userAccess = await listUserSectionAccess();

    expect(userAccess.some((row) => row.articleCount > 0 && row.read)).toBe(true);
    expect(
      userAccess.some(
        (row) => row.articleCount === 0 && !row.read && !row.update,
      ),
    ).toBe(true);
    expect(
      userAccess.some((row) => row.articleCount > 0 && row.read && !row.update),
    ).toBe(true);

    for (const row of userAccess) {
      if (!row.read) {
        expect(
          row.articleCount,
          `${row.userEmail} cannot read ${row.sectionPrefix} but has visible articles`,
        ).toBe(0);
      }
    }
  });
});
