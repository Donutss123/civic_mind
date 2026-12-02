
import { apiRequest } from './api'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'warga' | 'petugas' | 'admin'
  avatar_url?: string | null
}

type User = AuthUser

interface LoginPayload {
  email: string
  password: string
}

interface RegisterPayload {
  name: string
  email: string
  phone_number: string
  address: string
  place_of_birth: string
  date_of_birth: string
  password: string
}

interface LoginResponse {
  token: string
  user: User
}

export interface UpdateProfilePayload {
  name: string
  email: string
}

export interface ChangePasswordPayload {
  current_password: string
  new_password: string
}

export async function registerUser(payload: RegisterPayload) {
  return apiRequest<User>('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function loginUser(payload: LoginPayload) {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function saveSession(token: string, user: User) {
  localStorage.setItem('civicmind_token', token)
  localStorage.setItem('civicmind_user', JSON.stringify(user))
}

export function getToken() {
  return localStorage.getItem('civicmind_token')
}

export function getStoredUser(): User | null {
  const storedUser = localStorage.getItem('civicmind_user')

  if (!storedUser) return null

  try {
    return JSON.parse(storedUser) as User
  } catch {
    localStorage.removeItem('civicmind_user')
    return null
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const token = getToken()

  if (!token) return null

  const response = await apiRequest<User>('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.success || !response.data) {
    return null
  }

  saveSession(token, response.data)
  return response.data
}

export async function updateMyProfile(
  payload: UpdateProfilePayload,
): Promise<User> {
  const token = getToken()

  if (!token) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  const response = await apiRequest<User>('/users/me', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
    }),
  })

  if (!response.success || !response.data) {
    throw new Error(response.message || 'Gagal memperbarui profil.')
  }

  saveSession(token, response.data)
  return response.data
}

// ==================== UPLOAD FOTO PROFIL ====================

export async function uploadMyAvatar(file: File): Promise<User> {
  const token = getToken()

  if (!token) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  const formData = new FormData()
  formData.append('photo', file)

  const response = await apiRequest<User>('/users/me/avatar', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  })

  if (!response.success || !response.data) {
    throw new Error(response.message || 'Gagal memperbarui foto profil.')
  }

  saveSession(token, response.data)
  return response.data
}

// ==================== UBAH PASSWORD ====================

export async function changeMyPassword(
  payload: ChangePasswordPayload,
): Promise<void> {
  const token = getToken()

  if (!token) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  const response = await apiRequest<{ changed: boolean }>(
    '/users/me/password',
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    },
  )

  if (!response.success) {
    throw new Error(response.message || 'Gagal mengubah password.')
  }
}

export function logoutUser() {
  localStorage.removeItem('civicmind_token')
  localStorage.removeItem('civicmind_user')
}

export function clearSession() {
  logoutUser()
}
