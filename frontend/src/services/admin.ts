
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
  avatar_url: string | null
}

export interface CreatePetugasPayload {
  name: string
  email: string
  phone_number: string
  address: string
  place_of_birth: string
  date_of_birth: string
  password: string
  photo: File
}

// =====================================================
// AMBIL DIREKTORI PENGGUNA
// =====================================================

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

// =====================================================
// ADMIN TAMBAH PETUGAS
// =====================================================

export async function createAdminPetugas(
  payload: CreatePetugasPayload
): Promise<AdminDirectoryUser> {
  const token = getAuthToken()

  if (!token) {
    throw new Error(
      'Sesi login tidak ditemukan. Silakan login kembali.'
    )
  }

  const formData = new FormData()

  formData.append('name', payload.name)
  formData.append('email', payload.email)
  formData.append('phone_number', payload.phone_number)
  formData.append('address', payload.address)
  formData.append('place_of_birth', payload.place_of_birth)
  formData.append('date_of_birth', payload.date_of_birth)
  formData.append('password', payload.password)
  formData.append('photo', payload.photo)

  // Browser mengatur multipart boundary secara otomatis.
  const response = await apiRequest<AdminDirectoryUser>(
    '/users/petugas',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    }
  )

  if (!response.success || !response.data) {
    throw new Error(
      response.message || 'Gagal membuat akun petugas.'
    )
  }

  return response.data
}
