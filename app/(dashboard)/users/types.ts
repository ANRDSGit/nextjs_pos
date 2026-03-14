export interface Role {
  id: number
  name: string
  guard_name: string
}

export interface User {
  id: number
  name: string
  email: string
  username: string
  is_active: boolean
  email_verified_at?: string
  created_at?: string
  updated_at?: string
  roles: Role[]
}

export interface UserFormData {
  name: string
  email: string
  username: string
  password?: string
  password_confirmation?: string
  role_id: string
  superAdminPassword?: string
}
