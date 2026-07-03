import { redirect } from "next/navigation";
import Link from "next/link";
import { logout } from "@/app/actions";
import { currentUserEmail } from "@/lib/current-user";
import {
  getUserByEmail,
  listVisibleArticles,
} from "@/lib/kb";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ article?: string }>;
};

function MarkdownBody({ body }: { body: string }) {
  return <div className="markdown-body">{body}</div>;
}

function AccessPills({ read, update }: { read: boolean; update: boolean }) {
  return (
    <div className="access-summary" aria-label="Article access">
      <span className={read ? "access-pill access-yes" : "access-pill access-no"}>
        Read {read ? "yes" : "no"}
      </span>
      <span className={update ? "access-pill access-yes" : "access-pill access-no"}>
        Edit {update ? "yes" : "no"}
      </span>
    </div>
  );
}

function AdminOverride({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return <span className="access-pill access-admin">Admin override</span>;
}

export default async function KnowledgeBasePage({ searchParams }: PageProps) {
  const email = await currentUserEmail();
  if (!email) {
    redirect("/");
  }
  const params = await searchParams;
  const [user, articles] = await Promise.all([
    getUserByEmail(email),
    listVisibleArticles(email),
  ]);
  if (!user) {
    redirect("/");
  }

  const selected =
    articles.find((article) => article.slug === params.article) ??
    articles[0] ??
    null;

  return (
    <>
      <section className="impact-hero">
        <div>
          <span className="eyebrow">Knowledge base</span>
          <h1>Rocketry KB</h1>
          <p className="lede">
            Signed in as <strong>{user.fullName}</strong>, {user.title}.
          </p>
        </div>
        <div className="button-row">
          {user.globalPermissions.includes("kb:admin") ? (
            <Link href="/access" className="button button-ghost">
              Access rules
            </Link>
          ) : null}
          <form action={logout}>
            <button type="submit" className="button button-ghost">
              Log out
            </button>
          </form>
        </div>
      </section>

      {articles.length === 0 ? (
        <section className="panel">
          <h2>No articles visible</h2>
          <p className="muted">This user is not in a group with KB access.</p>
        </section>
      ) : (
        <div className="kb-workspace">
          <aside className="panel kb-sidebar">
            <h2>Articles</h2>
            <nav className="article-list" aria-label="Knowledge base articles">
              {articles.map((article) => (
                <Link
                  key={article.id}
                  className={
                    selected?.id === article.id
                      ? "article-list-item active"
                      : "article-list-item"
                  }
                  href={article.path}
                >
                  <span>{article.title}</span>
                  <small>{article.path}</small>
                </Link>
              ))}
            </nav>
          </aside>

          <section className="panel article-detail">
            {selected ? (
              <>
                <div className="project-head">
                  <div>
                    <span className="eyebrow">{selected.category}</span>
                    <h2>{selected.title}</h2>
                    <p className="lede">{selected.summary}</p>
                    <code>{selected.path}</code>
                    <AccessPills
                      read={selected.access.read}
                      update={selected.access.update}
                    />
                    <AdminOverride enabled={user.globalPermissions.includes("kb:admin")} />
                  </div>
                </div>

                <MarkdownBody body={selected.body} />
              </>
            ) : null}
          </section>
        </div>
      )}
    </>
  );
}
