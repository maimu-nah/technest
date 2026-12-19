import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { CredentialsSignin } from "next-auth";

type BackendUser = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  photoURL?: string;
};

type LoginResponse = {
  success?: boolean;
  data?: {
    user?: BackendUser;
    accessToken?: string;
  };
  message?: string;
};

class LoginError extends CredentialsSignin {
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/auth/login",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== "string" || typeof password !== "string") {
          throw new LoginError("Email and password are required");
        }

        const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
        let res: Response;
        let payload: LoginResponse | null = null;
        try {
          res = await fetch(`${base}/api/v1/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          payload = (await res.json().catch(() => null)) as LoginResponse | null;
        } catch {
          throw new LoginError("Unable to connect to the server. Please try again.");
        }

        if (!res.ok || !payload?.data?.user || !payload?.data?.accessToken) {
          throw new LoginError(payload?.message || "Invalid email or password");
        }

        const user = payload.data.user;
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          photoURL: user.photoURL,
          accessToken: payload.data.accessToken,
        } as any;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as any;
        token.id = u.id;
        token.role = u.role;
        token.photoURL = u.photoURL;
        token.accessToken = u.accessToken;
        token.name = u.name;
        token.email = u.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const su = session.user as any;
        su.id = (token.id as string) || "";
        su.role = (token.role as "customer" | "admin") || "customer";
        su.photoURL = token.photoURL as string | undefined;
        session.user.name = (token.name as string) || session.user.name || "";
        session.user.email = (token.email as string) || session.user.email || "";
      }
      (session as any).accessToken = token.accessToken as string | undefined;
      return session;
    },
  },
});
