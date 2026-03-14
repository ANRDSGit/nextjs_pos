'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import bcrypt from 'bcryptjs'
import { User, Role, UserFormData } from '@/app/(dashboard)/users/types'
import { auth } from '@/auth'
import { Prisma } from '@/lib/prisma-client-mysql'

async function getSessionUser() {
    const session = await auth()
    const email = (session?.user as any)?.email as string | undefined
    if (!email) return null
    return prisma.users.findUnique({ where: { email } })
}

async function requireSuperAdminWithPassword(superAdminPassword: string | undefined) {
    if (!superAdminPassword) {
        return { ok: false as const, error: 'Super admin password is required' }
    }

    const requester = await getSessionUser()
    if (!requester) return { ok: false as const, error: 'Unauthorized' }

    const requesterRoles = await prisma.user_roles.findMany({
        where: { user_id: requester.id },
        include: { roles: true },
    })

    const requesterIsSuperAdmin = requesterRoles.some((r) => r.roles.name === 'super_admin')
    const requesterIsAdmin = requesterRoles.some((r) => r.roles.name === 'admin')

    // If the requester is already a super-admin, validate against their own password.
    if (requesterIsSuperAdmin) {
        const valid = await bcrypt.compare(superAdminPassword, requester.password)
        if (!valid) return { ok: false as const, error: 'Invalid super admin password' }

        return { ok: true as const, actor: requester, requestedBy: requester }
    }

    // If the requester is an admin, allow them to approve privileged actions by
    // supplying a super-admin password. We validate it against an existing
    // super-admin account and execute the privileged procedure as that account.
    if (!requesterIsAdmin) {
        return { ok: false as const, error: 'Super admin privileges required' }
    }

    const superAdminRole = await prisma.roles.findFirst({
        where: { name: 'super_admin', guard_name: 'web' },
        orderBy: { id: 'asc' },
    })
    if (!superAdminRole) {
        return { ok: false as const, error: 'Super admin role is not configured' }
    }

    const superAdminLink = await prisma.user_roles.findFirst({
        where: { role_id: superAdminRole.id },
        include: { users: true },
        orderBy: { user_id: 'asc' },
    })

    const superAdminUser = superAdminLink?.users
    if (!superAdminUser) {
        return { ok: false as const, error: 'No super admin user found' }
    }
    if (!superAdminUser.is_active) {
        return { ok: false as const, error: 'Super admin account is inactive' }
    }

    const valid = await bcrypt.compare(superAdminPassword, superAdminUser.password)
    if (!valid) return { ok: false as const, error: 'Invalid super admin password' }

    return { ok: true as const, actor: superAdminUser, requestedBy: requester }
}

async function issueSuperAdminConfirmationToken(superAdminUserId: number, expiresInSeconds = 300) {
    await prisma.$executeRawUnsafe(
        'CALL sp_user_issue_superadmin_confirmation(?, ?)',
        superAdminUserId,
        expiresInSeconds
    )

    const row = await prisma.superadmin_confirmations.findFirst({
        where: {
            super_admin_user_id: superAdminUserId,
            used_at: null,
            expires_at: { gt: new Date() },
        },
        orderBy: { issued_at: 'desc' },
    })

    if (!row?.token) throw new Error('Failed to issue confirmation token')
    return row.token
}

export async function getUsers(): Promise<{ success: boolean; users?: User[]; error?: string }> {
  try {
        const users = await prisma.users.findMany({
            orderBy: { created_at: 'desc' },
            include: {
                user_roles: {
                    include: {
                        roles: true,
                    },
                },
            },
        })

        // Super admin users are provisioned/managed outside the dashboard.
        // Keep them out of the list view to reduce accidental edits.
        const nonSuperAdminUsers = users.filter(
            (u) => !u.user_roles.some((ur) => ur.roles.name === 'super_admin')
        )

        const usersWithRoles: User[] = nonSuperAdminUsers.map((user) => ({
            id: user.id,
            name: user.name,
            email: user.email ?? '',
            username: user.username,
            is_active: user.is_active,
            email_verified_at: user.email_verified_at?.toISOString(),
            created_at: user.created_at?.toISOString(),
            updated_at: user.updated_at?.toISOString(),
            roles: user.user_roles.map((ur) => ({
                id: ur.roles.id,
                name: ur.roles.name,
                guard_name: ur.roles.guard_name,
            })),
        }))

        return { success: true, users: usersWithRoles }

  } catch (error) {
    console.error('Failed to fetch users:', error)
    return { success: false, error: 'Failed to fetch users' }
  }
}

export async function getUser(id: number): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
                const user = await prisma.users.findUnique({
                    where: { id },
                    include: {
                        user_roles: {
                            include: { roles: true },
                        },
                    },
                })

        if (!user) {
            return { success: false, error: 'User not found' }
        }

        const userWithRoles: User = {
            id: user.id,
            name: user.name,
            email: user.email ?? '',
            username: user.username,
            is_active: user.is_active,
            email_verified_at: user.email_verified_at?.toISOString(),
            created_at: user.created_at?.toISOString(),
            updated_at: user.updated_at?.toISOString(),
            roles: user.user_roles.map((ur) => ({
              id: ur.roles.id,
              name: ur.roles.name,
              guard_name: ur.roles.guard_name,
            })),
        }

        return { success: true, user: userWithRoles }
    } catch (error) {
        console.error('Failed to fetch user:', error)
        return { success: false, error: 'Failed to fetch user' }
    }
}

export async function getRoles(): Promise<Role[]> {
    try {
        const roles = await prisma.roles.findMany({
            orderBy: { name: 'asc' }
        })

        return roles.map(r => ({
            id: r.id,
            name: r.name,
            guard_name: r.guard_name
        }))
    } catch (error) {
        console.error('Failed to fetch roles:', error)
        return []
    }
}

export async function createUser(data: UserFormData) {
  try {
        const { name, email, username, password, role_id } = data

        const actor = await getSessionUser()
        if (!actor) {
            return { success: false, error: 'Unauthorized' }
        }
    
    // Check if email exists
    const existing = await prisma.users.findUnique({ where: { email } })
    if (existing) {
        return { success: false, error: 'Email already exists' }
    }

        const existingUsername = await prisma.users.findUnique({ where: { username } })
        if (existingUsername) {
            return { success: false, error: 'Username already exists' }
        }

    if (!password) {
        return { success: false, error: 'Password is required' }
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const role = await prisma.roles.findUnique({ where: { id: Number(role_id) } })
    if (!role) return { success: false, error: 'Invalid role' }

    // Super admin users must be provisioned manually (outside the dashboard).
    if (role.name === 'super_admin') {
        return { success: false, error: 'Creating super admin users is not allowed' }
    }

    // Use stored procedure (enforces admin/super_admin role checks in DB)
        await prisma.$executeRawUnsafe(
            'CALL sp_user_create_account_with_role(?, ?, ?, ?, ?, ?, ?)',
      actor.id,
      username,
      name,
      email,
      hashedPassword,
      role.name,
      1
    )

    revalidatePath('/users')
    return { success: true }

  } catch (error) {
    console.error('Failed to create user:', error)
        const message = error instanceof Error ? error.message : String(error)
        return {
            success: false,
            error:
                process.env.NODE_ENV === 'production'
                    ? 'Failed to create user'
                    : `Failed to create user: ${message}`
        }
  }
}

export async function updateUser(id: number, data: UserFormData) {
    try {
            const { name, email, username, password, role_id, superAdminPassword } = data

            const actor = await getSessionUser()
            if (!actor) return { success: false, error: 'Unauthorized' }

            const existing = await prisma.users.findUnique({ where: { id } })
            if (!existing) return { success: false, error: 'User not found' }

            // Determine current role (single-role system) to avoid requiring
            // super-admin confirmation when the role isn't actually changing.
            const existingRoles = await prisma.user_roles.findMany({
                where: { user_id: id },
                include: { roles: true },
            })
            const existingRoleName = existingRoles[0]?.roles?.name

            // Profile update (name/email/username) can be performed directly, but we log the change.
            const updateData: { name: string; email: string; username: string; updated_at: Date } = {
                name,
                email,
                username,
                updated_at: new Date(),
            }

            // Perform profile update first
            await prisma.users.update({
                where: { id },
                data: updateData,
            })

            // Audit profile update
            const profileChanged =
                existing.name !== name || existing.email !== email || existing.username !== username

            if (profileChanged) {
                await prisma.user_change_logs.create({
                    data: {
                        target_user_id: id,
                        changed_by_user_id: actor.id,
                        action: 'UPDATE_PROFILE',
                        old_values: {
                            name: existing.name,
                            email: existing.email,
                            username: (existing as any).username,
                        },
                        new_values: {
                            name,
                            email,
                            username,
                        },
                        changed_at: new Date(),
                    },
                })
            }

            // Privileged operations: password reset and role changes
            if (password) {
                const gate = await requireSuperAdminWithPassword(superAdminPassword)
                if (!gate.ok) return { success: false, error: gate.error }

                const token = await issueSuperAdminConfirmationToken(gate.actor.id, 300)
                const newHash = await bcrypt.hash(password, 10)

                await prisma.$executeRawUnsafe(
                    'CALL sp_user_reset_account_password(?, ?, ?, ?, ?)',
                    gate.actor.id,
                    token,
                    id,
                    newHash,
                    `Reset via dashboard (requested by ${gate.requestedBy.username || gate.requestedBy.email})`
                )
            }

            if (role_id) {
                // Only attempt role update when provided AND actually changed.
                // The UI always submits role_id, so we must compare against the current role.
                const role = await prisma.roles.findUnique({ where: { id: Number(role_id) } })
                if (!role) return { success: false, error: 'Invalid role' }

                const roleActuallyChanged = role.name !== existingRoleName
                if (roleActuallyChanged) {
                    const gate = await requireSuperAdminWithPassword(superAdminPassword)
                    if (!gate.ok) return { success: false, error: gate.error }

                    const token = await issueSuperAdminConfirmationToken(gate.actor.id, 300)
                    await prisma.$executeRawUnsafe(
                        'CALL sp_user_set_account_role(?, ?, ?, ?, ?)',
                        gate.actor.id,
                        token,
                        id,
                        role.name,
                        `Role change via dashboard (requested by ${gate.requestedBy.username || gate.requestedBy.email})`
                    )
                }
            }
  
      revalidatePath('/users')
      return { success: true }
  
    } catch (error) {
      console.error('Failed to update user:', error)
            const message = error instanceof Error ? error.message : String(error)
            return {
                success: false,
                error:
                    process.env.NODE_ENV === 'production'
                        ? 'Failed to update user'
                        : `Failed to update user: ${message}`
            }
    }
}

export async function deleteUser(id: number) {
    try {
                const actor = await getSessionUser()
                if (!actor) return { success: false, error: 'Unauthorized' }

                const existing = await prisma.users.findUnique({ where: { id } })
                if (!existing) return { success: false, error: 'User not found' }

                await prisma.$transaction(async (tx) => {
                    // Log before deleting so the FK reference to target_user_id is still valid
                    await tx.user_change_logs.create({
                        data: {
                            target_user_id: id,
                            changed_by_user_id: actor.id,
                            action: 'DELETE_USER',
                            old_values: {
                                name: existing.name,
                                email: existing.email,
                                username: (existing as any).username,
                            },
                            new_values: Prisma.DbNull,
                            changed_at: new Date(),
                        },
                    })

                    await tx.user_roles.deleteMany({ where: { user_id: id } })
                    await tx.users.delete({ where: { id } })
                })

        revalidatePath('/users')
        return { success: true }
    } catch (error) {
        console.error('Failed to delete user:', error)
        return { success: false, error: 'Failed to delete user' }
    }
}

export async function setUserActiveStatus(
    targetUserId: number,
    isActive: boolean,
    superAdminPassword: string | undefined
): Promise<{ success: boolean; error?: string }> {
    try {
        const gate = await requireSuperAdminWithPassword(superAdminPassword)
        if (!gate.ok) return { success: false, error: gate.error }

        const token = await issueSuperAdminConfirmationToken(gate.actor.id, 300)

        await prisma.$executeRawUnsafe(
            'CALL sp_user_set_account_active_status(?, ?, ?, ?, ?)',
            gate.actor.id,
            token,
            targetUserId,
            isActive ? 1 : 0,
            `${isActive ? 'Activate' : 'Deactivate'} via dashboard (requested by ${
                gate.requestedBy.username || gate.requestedBy.email
            })`
        )

        revalidatePath('/users')
        return { success: true }
    } catch (error) {
        console.error('Failed to set user active status:', error)
        const message = error instanceof Error ? error.message : String(error)
        return {
            success: false,
            error:
                process.env.NODE_ENV === 'production'
                    ? 'Failed to update user status'
                    : `Failed to update user status: ${message}`,
        }
    }
}
