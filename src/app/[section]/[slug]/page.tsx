import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUserEmail } from "@/lib/current-user";
import {
  getUserByEmail,
  getVisibleArticleByPath,
} from "@/lib/kb";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ section: string; slug: string }>;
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

export default async function ArticlePathPage({ params }: PageProps) {
  const email = await currentUserEmail();
  if (!email) {
    redirect("/");
  }

  const [user, routeParams] = await Promise.all([
    getUserByEmail(email),
    params,
  ]);
  if (!user) {
    redirect("/");
  }

  const path = `/${routeParams.section}/${routeParams.slug}`;
  const article = await getVisibleArticleByPath(email, path);

  if (!article) {
    return (
      <section className="panel panel-denied">
        <span className="eyebrow">Not visible</span>
        <h1>Article unavailable</h1>
        <p className="requires">
          <strong>{user.fullName}</strong> does not have read access to{" "}
          <code>{path}</code>, or the article does not exist.
        </p>
        <div className="button-row">
          <Link href="/kb" className="button button-ghost">
            Back to KB
          </Link>
          <Link href="/" className="button button-ghost">
            Switch user
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="impact-hero">
        <div>
          <span className="eyebrow">{article.category}</span>
          <h1>{article.title}</h1>
          <p className="lede">
            Signed in as <strong>{user.fullName}</strong>, {user.title}.
          </p>
          <code>{article.path}</code>
          <AccessPills
            read={article.access.read}
            update={article.access.update}
          />
          <AdminOverride enabled={user.globalPermissions.includes("kb:admin")} />
        </div>
        <Link href="/kb" className="button button-ghost">
          All articles
        </Link>
      </section>

      <section className="panel article-detail">
        <p className="lede">{article.summary}</p>
        <MarkdownBody body={article.body} />
      </section>
    </>
  );
}
