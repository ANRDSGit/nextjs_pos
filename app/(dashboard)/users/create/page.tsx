import { getRoles, createUser } from '@/app/actions/users'
import UserForm from '@/components/Users/UserForm'

export const dynamic = 'force-dynamic'

export default async function CreateUserPage() {
  const roles = await getRoles()

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
         <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Create User</h1>
         <p className="text-sm text-zinc-500 dark:text-zinc-400">Add a new user to the system</p>
      </div>
      
      <UserForm 
         roles={roles} 
         onSubmit={createUser}
      />
    </div>
  )
}
