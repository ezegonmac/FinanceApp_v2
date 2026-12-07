import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { env } from "./env";
import { authenticate } from "./authenticate";

// AUT-001 Credential Login
export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }
        if (!email || !password) return null;
        return authenticate(email, password);
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  secret: env.AUTH_SECRET,
  callbacks: {
    // The user id is stored in the token's `sub` claim on sign-in.
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    // Expose it to server code as session.user.id.
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
