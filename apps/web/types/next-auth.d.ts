import type { DefaultSession } from "next-auth";

// AUT-001 The session identifies the signed-in user.
declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}
