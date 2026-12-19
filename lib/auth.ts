import type { NextAuthOptions } from "next-auth"
import type { Adapter } from "next-auth/adapters"
import GoogleProvider from "next-auth/providers/google"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/prisma"

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as Adapter,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
  ],
  callbacks: {
    session: async ({ session, user }) => {
      if (session?.user) {
        (session.user as { id?: string }).id = user.id;
      }
      return session;
    },
  },
}

/**
 * The signed-in customer's user ID, or null. Google sign-in is optional, so if it
 * is not set up (e.g. on preview deployments) this returns null instead of failing.
 */
export async function getOptionalUserId(): Promise<string | null> {
  // Read the request cookies outside the try, so Next.js still knows the page
  // depends on who is visiting (otherwise it could be built once as a static page).
  const { cookies } = await import('next/headers')
  await cookies()
  try {
    const { getServerSession } = await import('next-auth/next')
    const session = await getServerSession(authOptions)
    return (session?.user as { id?: string } | undefined)?.id ?? null
  } catch (error) {
    console.error('Could not read sign-in session:', error)
    return null
  }
}
