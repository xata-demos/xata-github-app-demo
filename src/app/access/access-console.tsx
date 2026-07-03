"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { savePathAccessLevel } from "@/app/actions";

const ACCESS_LEVELS = ["none", "view", "edit"] as const;
type AccessLevel = (typeof ACCESS_LEVELS)[number];

type PathPermissionRow = {
  groupId: string;
  groupKey: string;
  groupName: string;
  pathPrefix: string;
  pathLabel: string;
  accessLevel: AccessLevel;
};

type UserSectionRow = {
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

type UserAccessSummaryRow = {
  userEmail: string;
  fullName: string;
  groups: string[];
  isAdmin: boolean;
  articleCount: number;
};

type RowStatus =
  | { state: "idle" }
  | { state: "saving" }
  | { state: "saved" }
  | { state: "error"; message: string };

function rowKey(row: Pick<PathPermissionRow, "groupId" | "pathPrefix">): string {
  return `${row.pathPrefix}:${row.groupId}`;
}

function computeUserSectionAccess(
  users: UserSectionRow[],
  pathMatrix: PathPermissionRow[],
): UserSectionRow[] {
  return users.map((user) => {
    if (user.isAdmin) {
      return { ...user, read: true, update: true };
    }
    const sectionRules = pathMatrix.filter(
      (rule) =>
        rule.pathPrefix === user.sectionPrefix &&
        user.groups.includes(rule.groupKey),
    );
    const update = sectionRules.some((rule) => rule.accessLevel === "edit");
    const read =
      update || sectionRules.some((rule) => rule.accessLevel === "view");
    return {
      ...user,
      articleCount: read ? user.sectionArticleCount : 0,
      read,
      update,
    };
  });
}

function summarizeUserAccess(rows: UserSectionRow[]): UserAccessSummaryRow[] {
  const summaries = new Map<string, UserAccessSummaryRow>();

  for (const row of rows) {
    const summary = summaries.get(row.userEmail);
    if (summary) {
      summary.articleCount += row.articleCount;
      continue;
    }

    summaries.set(row.userEmail, {
      userEmail: row.userEmail,
      fullName: row.fullName,
      groups: row.groups
        .filter((group) => group !== "everyone")
        .sort((a, b) => a.localeCompare(b)),
      isAdmin: row.isAdmin,
      articleCount: row.articleCount,
    });
  }

  return [...summaries.values()];
}

export function AccessConsole({
  initialPathMatrix,
  initialUserAccess,
}: {
  initialPathMatrix: PathPermissionRow[];
  initialUserAccess: UserSectionRow[];
}) {
  const [pathMatrix, setPathMatrix] =
    useState<PathPermissionRow[]>(initialPathMatrix);
  const [userAccessSeed, setUserAccessSeed] =
    useState<UserSectionRow[]>(initialUserAccess);
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({});
  const [, startTransition] = useTransition();

  useEffect(() => {
    setPathMatrix(initialPathMatrix);
    setUserAccessSeed(initialUserAccess);
  }, [initialPathMatrix, initialUserAccess]);

  const userAccess = useMemo(
    () => summarizeUserAccess(computeUserSectionAccess(userAccessSeed, pathMatrix)),
    [userAccessSeed, pathMatrix],
  );

  function setRowStatus(key: string, status: RowStatus) {
    setStatuses((current) => ({ ...current, [key]: status }));
  }

  function updateAccess(row: PathPermissionRow, accessLevel: AccessLevel) {
    const key = rowKey(row);
    const previous = pathMatrix;
    const next = pathMatrix.map((candidate) =>
      rowKey(candidate) === key ? { ...candidate, accessLevel } : candidate,
    );

    setPathMatrix(next);
    setRowStatus(key, { state: "saving" });

    startTransition(async () => {
      const result = await savePathAccessLevel({
        groupId: row.groupId,
        pathPrefix: row.pathPrefix,
        accessLevel,
      });

      if (!result.ok) {
        setPathMatrix(previous);
        setRowStatus(key, { state: "error", message: result.message });
        return;
      }

      setPathMatrix(result.pathMatrix);
      setUserAccessSeed(result.userAccess);
      setRowStatus(key, { state: "saved" });
      window.setTimeout(() => {
        setStatuses((current) => {
          if (current[key]?.state !== "saved") return current;
          return { ...current, [key]: { state: "idle" } };
        });
      }, 1400);
    });
  }

  return (
    <>
      <section className="panel">
        <h2>Group access by space</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Space</th>
                <th>Group</th>
                <th>Access</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pathMatrix.map((row) => {
                const status = statuses[rowKey(row)] ?? { state: "idle" };
                return (
                  <tr key={rowKey(row)}>
                    <td>
                      {row.pathLabel}
                      <div className="muted">{row.pathPrefix}</div>
                    </td>
                    <td>{row.groupName}</td>
                    <td>
                      <select
                        className="access-select"
                        aria-label={`${row.groupName} access for ${row.pathLabel}`}
                        value={row.accessLevel}
                        onChange={(event) =>
                          updateAccess(row, event.target.value as AccessLevel)
                        }
                      >
                        {ACCESS_LEVELS.map((option) => (
                          <option key={option} value={option}>
                            {option === "none"
                              ? "None"
                              : option === "view"
                                ? "View"
                                : "Edit"}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span
                        className={
                          status.state === "error"
                            ? "inline-status bad-text"
                            : status.state === "saved"
                              ? "inline-status ok-text status-saved"
                              : "inline-status muted"
                        }
                      >
                        {status.state === "saving"
                          ? "Saving..."
                          : status.state === "saved"
                            ? "Saved"
                            : status.state === "error"
                              ? status.message
                              : ""}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Effective user access</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Groups</th>
                <th>Accessible articles</th>
              </tr>
            </thead>
            <tbody>
              {userAccess.map((row) => (
                <tr key={row.userEmail}>
                  <td>
                    {row.fullName}
                    <div className="muted">{row.userEmail}</div>
                    {row.isAdmin ? (
                      <div className="muted">Admin override</div>
                    ) : null}
                  </td>
                  <td>
                    {row.groups.length > 0 ? (
                      <div className="role-hints">
                        {row.groups.map((group) => (
                          <span key={group} className="badge">
                            {group}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="muted">None</span>
                    )}
                  </td>
                  <td>{row.articleCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
