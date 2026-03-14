
'use server'
 
import { signIn, signOut, auth } from '@/auth'
import { AuthError } from 'next-auth'
import { headers } from 'next/headers'

export type AuthActionState =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string }

export async function authenticate(
  prevState: AuthActionState | undefined,
  formData: FormData,
) : Promise<AuthActionState> {
  try {
    // Get IP address and user agent from headers
    const headersList = await headers();
    const ipAddress = headersList.get('x-forwarded-for')?.split(',')[0] || 
                     headersList.get('x-real-ip') || 
                     '0.0.0.0';
    const userAgent = headersList.get('user-agent') || 'Unknown';

    const result = await signIn('credentials', {
      ...Object.fromEntries(formData),
      ipAddress,
      userAgent,
      redirect: false,
    })

    if (result?.error) {
        switch (result.error) {
            case 'CredentialsSignin':
          return { ok: false, error: 'Invalid credentials or account locked. Please try again.' }
            default:
          return { ok: false, error: 'Something went wrong.' }
        }
    }

    // Successful login: return a target route.
    // Use a hard navigation client-side to ensure cookies are committed before the next RSC load.
    // Middleware will further route cashiers/admins correctly.
    return { ok: true, redirectTo: '/' }

  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case 'CredentialsSignin':
          return { ok: false, error: 'Invalid credentials or account locked. Please try again.' }
        default:
          return { ok: false, error: 'Something went wrong.' }
      }
    }

    // Unknown/unhandled error
    console.error('authenticate: unexpected error', error)
    return { ok: false, error: 'Something went wrong.' }
  }
}

export async function logout() {
  await signOut({ redirectTo: '/login' });
}
