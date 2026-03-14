import { getUser, getRoles, updateUser } from '@/app/actions/users'
import EditUserClient from './EditUserClient'
import { notFound } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idParam } = await params
  const id = Number(idParam)

  if (!Number.isFinite(id)) {
    notFound()
  }

  const { user, success } = await getUser(id)
  
  if (!success || !user) notFound()

  const roles = await getRoles()
  
  // Transform User to UserFormData for initial state
  const initialRole = user.roles.length > 0 ? user.roles[0].id.toString() : ''
  const initialData = {
      name: user.name,
      email: user.email,
      username: user.username,
      role_id: initialRole
  }

  return (
    <EditUserClient
      user={user}
      roles={roles}
      initialData={initialData}
      userId={user.id}
    />
  )
}
