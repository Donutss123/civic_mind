
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

export interface AdminMonthlyStatistics {
  month: string
  summary: {
    total: number
    baru: number
    ditolak: number
    terverifikasi: number
    ditugaskan: number
    ditangani: number
    selesai: number
  }
  byDay: {
    day: number
    total: number
  }[]
  byCategory: {
    id: string | number | null
    name: string
    total: number
  }[]
}

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

export async function getAdminMonthlyStats(
  month: string
): Promise<AdminMonthlyStatistics> {
  const token = localStorage.getItem('civicmind_token')

  if (!token) {
    throw new Error(
      'Sesi login tidak ditemukan. Silakan login kembali.'
    )
  }

  const response = await fetch(
    `${API_BASE_URL}/api/reports/admin/monthly-stats?month=${encodeURIComponent(month)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  const result = await response.json().catch(() => null) as
    | ApiResponse<AdminMonthlyStatistics>
    | null

  if (!response.ok || !result?.success || !result.data) {
    throw new Error(
      result?.message || 'Gagal mengambil statistik bulanan.'
    )
  }

  return result.data
}
