import { getUsers, getRoles } from '@/app/actions/users'
import UsersClient from '@/components/Users/UsersClient'

export const dynamic = 'force-dynamic'

export default async function UsersPage() {
  const [{ users, success }, roles] = await Promise.all([getUsers(), getRoles()])

  return success && users ? (
    <UsersClient users={users} roles={roles} />
  ) : (
    <div className="p-4 bg-red-50 text-red-600 rounded-lg">
      Failed to load users.
    </div>
  )
}
