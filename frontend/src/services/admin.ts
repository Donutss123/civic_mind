import { apiRequest, getAuthToken } from './api'

export interface AdminDirectoryUser {
  id: string
  name: string
  email: string
  role: 'warga' | 'petugas'
}

export async function getAdminDirectoryUsers(): Promise<
  AdminDirectoryUser[]
> {
  const token = getAuthToken()

  if (!token) {
    throw new Error(
      'Sesi login tidak ditemukan. Silakan login kembali.'
    )
  }

  const response = await apiRequest<AdminDirectoryUser[]>(
    '/users/directory',
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  if (!response.success || !response.data) {
    throw new Error(
      response.message || 'Gagal mengambil daftar pengguna.'
    )
  }

  return response.data
}