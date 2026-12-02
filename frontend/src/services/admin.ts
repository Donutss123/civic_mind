
import { apiRequest, getAuthToken } from './api'

export interface AdminDirectoryUser {
  id: string | number
  name: string
  email: string
  role: 'warga' | 'petugas'
  phone_number: string | null
  address: string | null
  place_of_birth: string | null
  date_of_birth: string | null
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
