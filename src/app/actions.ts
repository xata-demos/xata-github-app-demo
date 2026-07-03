"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  listPathPermissionMatrix,
  listUserSectionAccess,
  setPathAccessLevelAsAdmin,
  type PathPermissionMatrixRow,
  type UserSectionAccessRow,
} from "@/lib/kb";
import {
  clearCurrentUserEmail,
  currentUserEmail,
  setCurrentUserEmail,
} from "@/lib/current-user";

export type AccessSnapshot = {
  pathMatrix: PathPermissionMatrixRow[];
  userAccess: UserSectionAccessRow[];
};

export type SavePathAccessLevelResult =
  | ({ ok: true; message: string } & AccessSnapshot)
  | { ok: false; message: string; missingPermission?: string };

export type ActionState = SavePathAccessLevelResult | null;

export async function switchUser(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim();
  if (email) {
    await setCurrentUserEmail(email);
  }
  redirect("/kb");
}

export async function logout(): Promise<void> {
  await clearCurrentUserEmail();
  redirect("/");
}

function required(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim();
}

export async function savePathAccessLevel(input: {
  groupId: string;
  pathPrefix: string;
  accessLevel: string;
}): Promise<SavePathAccessLevelResult> {
  const actor = await currentUserEmail();
  if (!actor) {
    return { ok: false, message: "Choose Alex Admin before changing access." };
  }
  const result = await setPathAccessLevelAsAdmin(
    actor,
    input.groupId,
    input.pathPrefix,
    input.accessLevel,
  );
  if (!result.ok) {
    return {
      ok: false,
      missingPermission: result.missingPermission,
      message: `Permission denied: requires ${result.missingPermission}.`,
    };
  }
  const [pathMatrix, userAccess] = await Promise.all([
    listPathPermissionMatrix(actor),
    listUserSectionAccess(actor),
  ]);
  revalidatePath("/access");
  revalidatePath("/kb");
  return { ok: true, message: "Saved.", pathMatrix, userAccess };
}

export async function setPathAccessLevel(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return savePathAccessLevel({
    groupId: required(formData.get("groupId")),
    pathPrefix: required(formData.get("pathPrefix")),
    accessLevel: required(formData.get("accessLevel")),
  });
}
