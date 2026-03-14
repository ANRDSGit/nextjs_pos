
import type { NextAuthConfig } from 'next-auth';
 
export const authConfig = {
  secret: process.env.AUTH_SECRET,
  pages: {
    signIn: '/login',
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnLogin = nextUrl.pathname.startsWith('/login');
      // Simple check for assets/api/public - expand if needed
      const isOnPublic = nextUrl.pathname.startsWith('/api') || 
                         nextUrl.pathname.startsWith('/_next') || 
                         nextUrl.pathname.includes('.'); 

      if (isOnPublic) return true;

      // ... existing authorized logic ...
      if (isOnLogin) {
        if (isLoggedIn) {
            // Redirect based on role
            const roles = (auth?.user as any)?.roles || [];
            const isAdmin = roles.includes('admin');
            const isCashier = roles.includes('cashier');
            const isSuperAdmin = roles.includes('super_admin');

            // Only cashier (non-admin) should land in POS
            if (isCashier && !isAdmin) return Response.redirect(new URL('/pos', nextUrl));

            // Admin + Super admin land on dashboard
            if (isAdmin || isSuperAdmin) return Response.redirect(new URL('/', nextUrl));

            // Unknown role: send to login
            return Response.redirect(new URL('/login', nextUrl));
        }
        return true;
      }

      // Protected Routes
      if (isLoggedIn) {
            const roles = (auth?.user as any)?.roles || [];
            const isOnPos = nextUrl.pathname.startsWith('/pos');
            const isAdmin = roles.includes('admin');
            const isCashier = roles.includes('cashier');
            const isSuperAdmin = roles.includes('super_admin');
             
            // Admin can access everything
            if (isAdmin) return true;

            // Super admin: dashboard only (block POS)
            if (isSuperAdmin) {
              if (isOnPos) return Response.redirect(new URL('/', nextUrl));
              return true;
            }

            // Cashier: POS only
            if (isCashier) {
              if (!isOnPos) return Response.redirect(new URL('/pos', nextUrl));
              return true;
            }

            // No role: block
            return Response.redirect(new URL('/login', nextUrl));
      }
      
      return false; // Redirect unauthenticated to login
    },
    async jwt({ token, user }) {
      if (user) {
          ;(token as any).id = (user as any).id
          ;(token as any).roles = (user as any).roles
      }
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
          ;(session.user as any).id = (token as any).id
          ;(session.user as any).roles = (token as any).roles
      }
      return session
    }
  },
  providers: [], // Configured in auth.ts
} satisfies NextAuthConfig;
