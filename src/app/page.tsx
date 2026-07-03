import { switchUser } from "@/app/actions";
import { listDemoUsers } from "@/lib/kb";

export const dynamic = "force-dynamic";

function personaLabel(persona: string): string {
  return persona === "admin"
    ? "Administrator"
    : persona === "leadership"
      ? "Leadership"
      : persona === "contributor"
        ? "Contributor"
        : "Team";
}

export default async function UserSelectionPage() {
  const users = await listDemoUsers();

  return (
    <>
      <section className="impact-hero">
        <div>
          <span className="eyebrow">Rocketry KB</span>
          <h1>Choose a demo user</h1>
          <p className="lede">
            This demo skips authentication. Pick a user to see the knowledge
            base exactly as their permissions allow.
          </p>
        </div>
      </section>

      <ul className="card-grid">
        {users.map((user) => (
          <li key={user.email} className="card user-card">
            <div>
              <div className="card-title">{user.fullName}</div>
              <div className="muted">{user.title}</div>
              <div className="role-hints">
                <span className={user.persona === "admin" ? "badge badge-ok" : "badge"}>
                  {personaLabel(user.persona)}
                </span>
                {user.groups.map((group) => (
                  <span key={group} className="badge">
                    {group}
                  </span>
                ))}
              </div>
            </div>
            <form action={switchUser}>
              <input type="hidden" name="email" value={user.email} />
              <button type="submit" className="button">
                Continue as {user.fullName.split(" ")[0]}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
