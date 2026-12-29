'use server'

import { redirect } from 'next/navigation'
import { protectApiRoute } from '@auth/authorization'
import { cookies } from 'next/headers'
import { prismaClient } from '@db/client'

export interface AuthorizedUser {
  id: string
  email: string
  firstName?: string | null
}

// Verify and return the authenticated user.
export async function getAuthorizedUser(
  currentPath: string
): Promise<AuthorizedUser> {
  // 1. Check the current request's authentication state.
  const authResult = await protectApiRoute(currentPath)

  // 2. Refresh expired tokens via the Route Handler (mutates cookies).
  if (authResult.status === 'failed') {
    redirect(`/api/auth/refresh?callbackUrl=${encodeURIComponent(currentPath)}`)
  }

  // 3. Redirect to login if authentication failed or user data is missing.
  if (authResult.status === 'error' || !authResult.data) {
    redirect(`/login?callbackUrl=${encodeURIComponent(currentPath)}`)
  }

  // 4. Return the verified user payload.
  return authResult.data as AuthorizedUser
}

// Log the user out, clear auth cookies, and delete stored sessions.
export async function logout(currentPath: string): Promise<never> {
  // 1. Verify the caller has a valid session before deleting records.
  const authResult = await protectApiRoute(currentPath)

  if (
    authResult.status === 'failed' ||
    authResult.status === 'error' ||
    !authResult.data
  ) {
    redirect(`/login?callbackUrl=${encodeURIComponent(currentPath)}`)
  }

  // 2. Clear both authentication cookies.
  const user = authResult.data as AuthorizedUser
  const cookieStore = await cookies()
  cookieStore.delete('jwtAccessToken')
  cookieStore.delete('jwtRefreshToken')

  // 3. Delete all stored sessions for this user.
  try {
    await prismaClient.session.deleteMany({
      where: {
        userId: user.id,
      },
    })
  } catch (err) {
    // Continue logout even if session cleanup fails.
    console.error('Database failed to clear sessions:', err)
  }

  // 4. Send the user back to the login page.
  redirect('/login')
}