import { cookies } from "next/headers";

export const DEMO_USER_COOKIE = "demo_user";

// No real auth in this demo: the acting user is whoever the demo_user cookie
// says it is, set from the user switcher on the home page.
export async function currentUserEmail(): Promise<string | null> {
  const store = await cookies();
  return store.get(DEMO_USER_COOKIE)?.value ?? null;
}

// Only callable from a Server Action or Route Handler.
export async function setCurrentUserEmail(email: string): Promise<void> {
  const store = await cookies();
  store.set(DEMO_USER_COOKIE, email, { path: "/", sameSite: "lax" });
}

export async function clearCurrentUserEmail(): Promise<void> {
  const store = await cookies();
  store.delete(DEMO_USER_COOKIE);
}
