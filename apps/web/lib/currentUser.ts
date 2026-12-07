import { auth } from "./auth";

// AUT-001 Session identifies the user
// Returns the numeric id of the signed-in user. Throws when there is no valid
// session, so callers never run user-scoped work for an anonymous request.
export async function requireUserId(): Promise<number> {
  const session = await auth();
  const id = Number(session?.user?.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Unauthorized");
  }
  return id;
}
