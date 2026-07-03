import type { Metadata } from "next";
import Link from "next/link";
import { getSql } from "@/db/client";
import { currentUserEmail } from "@/lib/current-user";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rocketry KB",
  description: "A small knowledge-base app with database-driven permissions",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const email = await currentUserEmail();
  let fullName: string | null = null;
  if (email) {
    const [row] = await getSql()<{ fullName: string }[]>`
      select full_name as "fullName" from users where email = ${email}
    `;
    fullName = row?.fullName ?? null;
  }
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <nav className="topbar-nav">
            <Link href="/" className="brand">
              Rocketry KB
            </Link>
            {email ? (
              <>
                <Link href="/kb" className="topbar-link">
                  Knowledge base
                </Link>
                <Link href="/access" className="topbar-link">
                  Access rules
                </Link>
              </>
            ) : null}
          </nav>
          <div className="topbar-user">
            {email ? (
              <span>
                Acting as <strong>{fullName ?? email}</strong>{" "}
                <span className="muted">({email})</span>
              </span>
            ) : (
              <span className="muted">No user selected</span>
            )}
            <Link href="/" className="button button-ghost">
              {email ? "Switch user" : "Choose user"}
            </Link>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
