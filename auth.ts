
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { authConfig } from "./auth.config"

interface AuthUser {
  id: string;
  name: string;
  email: string;
  username: string;
  password: string;
  status: 'ACTIVE' | 'ACCOUNT_LOCKED' | 'INACTIVE' | 'NOT_FOUND';
  unlock_time?: Date | null;
  roles: string;
}

async function authenticateUser(identifier: string, ipAddress: string = '0.0.0.0', userAgent: string = 'Unknown') {
  try {
    console.log('[authenticateUser] Authenticating user via secure query:', { identifier });
    
    // We use a direct query here instead of the stored procedure 'sp_authenticate_user'
    // to avoid Prisma compatibility issues with MySQL stored procedure result sets.
    // This query replicates the exact logic of the stored procedure.
    const result: any = await prisma.$queryRawUnsafe(
      `SELECT 
        u.id,
        u.name,
        u.email,
        u.username,
        u.password,
        u.email_verified_at,
        u.last_login_at,
        u.last_login_ip,
        u.failed_login_attempts,
        u.locked_until,
        CASE 
            WHEN u.is_active = 0 THEN 'INACTIVE'
            WHEN u.locked_until IS NOT NULL AND u.locked_until > NOW() THEN 'ACCOUNT_LOCKED'
            ELSE 'ACTIVE'
        END as status,
        u.locked_until as unlock_time,
        GROUP_CONCAT(r.name) as roles
      FROM tbl_user_accounts u
      LEFT JOIN tbl_user_account_roles ur ON u.id = ur.user_id
      LEFT JOIN tbl_user_roles r ON ur.role_id = r.id
      WHERE (u.email = ? OR u.username = ?)
      GROUP BY u.id, u.name, u.email, u.username, u.password, u.email_verified_at, 
               u.last_login_at, u.last_login_ip, u.failed_login_attempts, u.locked_until
      LIMIT 1`,
      identifier,
      identifier
    );
    
    if (Array.isArray(result) && result.length > 0) {
      const userData = result[0] as AuthUser;
      
      // Handle BigInt conversion if id is BigInt
      if (typeof userData.id === 'bigint') {
        userData.id = String(userData.id);
      }
      
      console.log('[authenticateUser] User found:', { id: userData.id, identifier, status: userData.status });
      return userData;
    }
    
    console.log('[authenticateUser] No user found');
    return null;
  } catch (error) {
    console.error('[authenticateUser] Error:', error);
    return null;
  }
}

async function recordLoginAttempt(
  email: string, 
  ipAddress: string = '0.0.0.0', 
  userAgent: string = 'Unknown', 
  successful: boolean
) {
  try {
    await prisma.$executeRawUnsafe(
      `CALL sp_record_login_attempt(?, ?, ?, ?)`,
      email,
      ipAddress,
      userAgent,
      successful ? 1 : 0
    );
  } catch (error) {
    console.error('Failed to record login attempt:', error);
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        console.log('[authorize] Starting authentication with credentials:', { 
          email: (credentials as any)?.email,
          hasPassword: !!(credentials as any)?.password 
        });
        
        const parsedCredentials = z
          .object({ 
            email: z.string().min(1), 
            password: z.string().min(6),
            ipAddress: z.string().optional(),
            userAgent: z.string().optional()
          })
          .safeParse(credentials);

        if (!parsedCredentials.success) {
          console.log('[authorize] Credential validation failed:', parsedCredentials.error);
          return null;
        }

        if (parsedCredentials.success) {
          const { email: identifier, password, ipAddress, userAgent } = parsedCredentials.data;
          console.log('[authorize] Credentials parsed successfully');
          
          const user = await authenticateUser(
            identifier, 
            ipAddress || '0.0.0.0', 
            userAgent || 'Unknown'
          );
          
          if (!user) {
            console.log('[authorize] No user returned from authenticateUser');
            await recordLoginAttempt(identifier, ipAddress || '0.0.0.0', userAgent || 'Unknown', false);
            return null;
          }
          
          console.log('[authorize] User retrieved, checking status:', user.status);
          
          // Check account status
          if (user.status === 'ACCOUNT_LOCKED') {
            console.log('[authorize] Account locked until:', user.unlock_time);
            return null;
          }

          if (user.status === 'INACTIVE') {
            console.log('[authorize] Account is inactive');
            return null;
          }
          
          if (user.status === 'NOT_FOUND') {
            console.log('[authorize] User status is NOT_FOUND');
            await recordLoginAttempt(identifier, ipAddress || '0.0.0.0', userAgent || 'Unknown', false);
            return null;
          }
          
          console.log('[authorize] Comparing passwords...');
          
          // Verify password
          const passwordsMatch = await bcrypt.compare(password, user.password);
          
          console.log('[authorize] Password match result:', passwordsMatch);
          
          if (passwordsMatch) {
            // Record successful login
            await recordLoginAttempt(identifier, ipAddress || '0.0.0.0', userAgent || 'Unknown', true);
            
            // Parse roles from comma-separated string
            const roles = user.roles ? user.roles.split(',') : [];
            
            console.log('[authorize] Authentication successful, returning user with roles:', roles);
            
            return {
              id: String(user.id),
              name: user.name,
              email: user.email,
              roles: roles
            };
          } else {
            console.log('[authorize] Password mismatch, recording failed attempt');
            // Record failed login
            await recordLoginAttempt(identifier, ipAddress || '0.0.0.0', userAgent || 'Unknown', false);
          }
        }
        
        console.log('[authorize] Authentication failed - returning null');
        return null;
      },
    }),
  ],
  callbacks: {
      ...authConfig.callbacks,
  },
});
