
const API_URL = 'http://localhost:5000/api'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'warga' | 'petugas' | 'admin'
}

type User = AuthUser

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

interface LoginPayload {
  email: string
  password: string
}

interface RegisterPayload {
  name: string
  email: string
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

// Mengirim request ke backend.
async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  const result = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      result?.message || 'Terjadi kesalahan pada server.',
    )
  }

  if (!result) {
    throw new Error('Respons server tidak valid.')
  }

  return result as ApiResponse<T>
}

// Mendaftarkan akun warga baru.
export async function registerUser(payload: RegisterPayload) {
  return request<User>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// Login dan mengambil token autentikasi.
export async function loginUser(payload: LoginPayload) {
  return request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// Menyimpan token dan informasi pengguna.
export function saveSession(token: string, user: User) {
  localStorage.setItem('civicmind_token', token)
  localStorage.setItem('civicmind_user', JSON.stringify(user))
}

// Mengambil token autentikasi.
export function getToken() {
  return localStorage.getItem('civicmind_token')
}

// Mengambil informasi pengguna dari penyimpanan lokal.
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

// Mengambil profil terbaru dari backend.
export async function getCurrentUser(): Promise<User | null> {
  const token = getToken()

  if (!token) return null

  const response = await request<User>('/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.success || !response.data) {
    return null
  }

  saveSession(token, response.data)

  return response.data
}

// Memperbarui profil warga yang sedang login.
export async function updateMyProfile(
  payload: UpdateProfilePayload,
): Promise<User> {
  const token = getToken()

  if (!token) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  const response = await request<User>('/users/me', {
    method: 'PATCH',
    headers: {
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

  // Perbarui data user lokal tanpa mengubah token.
  saveSession(token, response.data)

  return response.data
}

// Menghapus sesi pengguna.
export function logoutUser() {
  localStorage.removeItem('civicmind_token')
  localStorage.removeItem('civicmind_user')
}

// Alias untuk menjaga kompatibilitas dengan pemanggilan lama.
export function clearSession() {
  logoutUser()
}
