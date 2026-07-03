import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUserEmail } from "@/lib/current-user";
import {
  canManageKb,
  listPathPermissionMatrix,
  listUserSectionAccess,
} from "@/lib/kb";
import { AccessConsole } from "./access-console";

export const dynamic = "force-dynamic";

export default async function AccessPage() {
  const email = await currentUserEmail();
  if (!email) {
    redirect("/");
  }
  if (!(await canManageKb(email))) {
    return (
      <section className="panel panel-denied">
        <h1>Access manager required</h1>
        <p className="requires">
          Updating access rules requires <code>kb:manage_permissions</code>.
        </p>
        <Link href="/" className="button button-ghost">
          Choose another user
        </Link>
      </section>
    );
  }

  const [pathMatrix, userAccess] = await Promise.all([
    listPathPermissionMatrix(email),
    listUserSectionAccess(email),
  ]);

  return (
    <>
      <section className="impact-hero">
        <div>
          <span className="eyebrow">Database permissions</span>
          <h1>Access rules</h1>
          <p className="lede">
            Change group access in the database, then switch users to see the
            effective KB view.
          </p>
        </div>
        <Link href="/kb" className="button button-ghost">
          Back to KB
        </Link>
      </section>

      <AccessConsole
        initialPathMatrix={pathMatrix}
        initialUserAccess={userAccess}
      />
    </>
  );
}
