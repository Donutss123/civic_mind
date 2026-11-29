// Konfigurasi dan helper HTTP bersama untuk frontend CivicMind.
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

export const API_URL = `${API_BASE_URL}/api`

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  pagination?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem('civicmind_token')
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken()

  if (!token) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

export async function readApiResponse<T>(
  response: Response,
): Promise<ApiResponse<T>> {
  const result = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      result?.message || 'Terjadi kesalahan saat menghubungi server.',
    )
  }

  if (!result) {
    throw new Error('Respons server tidak valid.')
  }

  return result as ApiResponse<T>
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers)

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  })

  return readApiResponse<T>(response)
}