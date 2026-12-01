
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const API_URL = `${API_BASE_URL}/api`

export interface Category {
  id: string
  name: string
  description: string
}

export interface Petugas {
  id: string
  name: string
}

export interface ReportPayload {
  category_id: number
  title: string
  description: string
  location: string
  latitude: number
  longitude: number
  photo: File
}

export type ReportStatus =
  | 'BARU'
  | 'DITOLAK'
  | 'TERVERIFIKASI'
  | 'DITUGASKAN'
  | 'DITANGANI'
  | 'SELESAI'

export type AssignmentStatus =
  | 'MENUNGGU'
  | 'DITERIMA'
  | 'DITOLAK'

export type AssignmentBucket =
  | 'all'
  | 'pending'
  | 'active'
  | 'rejected'
  | 'completed'

export type ReportPhotoType = 'PROGRESS' | 'COMPLETION'

export interface ReportPhoto {
  id: string
  report_id: string
  uploaded_by: string
  photo_path: string
  photo_type: ReportPhotoType
  photo_url: string
  created_at: string
}

export interface ReportData {
  id: string
  user_id: string
  category_id: string
  category_name?: string
  title: string
  description: string
  location: string
  latitude: number | null
  longitude: number | null
  photo_url: string | null
  assigned_to: string | null
  assigned_to_name?: string | null
  assigned_to_email?: string | null
  status: ReportStatus
  assignment_status?: AssignmentStatus | null
  assignment_response_note?: string | null
  assignment_responded_at?: string | null
  rejection_reason?: string | null
  completion_description?: string | null
  cancellation_reason?: string | null
  verified_by?: string | null
  verified_at?: string | null
  created_at: string
  updated_at: string
}

export interface ReportPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedReports {
  reports: ReportData[]
  pagination: ReportPagination
}

export interface ReportStatistics {
  summary: {
    total: number
    baru: number
    ditolak: number
    terverifikasi: number
    ditugaskan: number
    ditangani: number
    selesai: number
  }
  byCategory: {
    id: string | null
    name: string | null
    total: number
  }[]
  byMonth: {
    year: number
    month: number
    total: number
  }[]
}

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  pagination?: ReportPagination
}

function getToken() {
  const token = localStorage.getItem('civicmind_token')

  if (!token) {
    throw new Error(
      'Sesi login tidak ditemukan. Silakan login kembali.'
    )
  }

  return token
}

function getAuthHeaders() {
  return {
    Authorization: `Bearer ${getToken()}`,
    'Content-Type': 'application/json',
  }
}

async function readResponse<T>(
  response: Response
): Promise<ApiResponse<T>> {
  const result = await response.json().catch(() => null)

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.message ||
        'Terjadi kesalahan saat menghubungi server.'
    )
  }

  return result as ApiResponse<T>
}

function toPaginatedReports(
  result: ApiResponse<ReportData[]>,
  page: number,
  limit: number
): PaginatedReports {
  return {
    reports: result.data,
    pagination: result.pagination ?? {
      page,
      limit,
      total: result.data.length,
      totalPages: Math.max(
        1,
        Math.ceil(result.data.length / limit)
      ),
    },
  }
}

// ======================================================
// KATEGORI DAN PETUGAS
// ======================================================

export async function getCategories(): Promise<Category[]> {
  const response = await fetch(`${API_URL}/categories`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  return (await readResponse<Category[]>(response)).data
}

export async function getPetugas(): Promise<Petugas[]> {
  const response = await fetch(`${API_URL}/users/petugas`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  return (await readResponse<Petugas[]>(response)).data
}

// ======================================================
// BUAT LAPORAN
// ======================================================

export async function createReport(
  payload: ReportPayload
): Promise<ReportData> {
  const formData = new FormData()

  formData.append('category_id', String(payload.category_id))
  formData.append('title', payload.title)
  formData.append('description', payload.description)
  formData.append('location', payload.location)
  formData.append('latitude', String(payload.latitude))
  formData.append('longitude', String(payload.longitude))
  formData.append('photo', payload.photo)

  const response = await fetch(`${API_URL}/reports`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
    body: formData,
  })

  return (await readResponse<ReportData>(response)).data
}

// ======================================================
// DAFTAR LAPORAN UMUM
// ======================================================

export async function getReportsPaginated(
  page = 1,
  limit = 5,
  statuses?: ReportStatus[]
): Promise<PaginatedReports> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })

  if (statuses !== undefined) {
    if (statuses.length === 0) {
      throw new Error('Filter status tidak boleh kosong.')
    }

    params.set('statuses', statuses.join(','))
  }

  const response = await fetch(
    `${API_URL}/reports?${params.toString()}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  )

  const result = await readResponse<ReportData[]>(response)

  return toPaginatedReports(result, page, limit)
}

// ======================================================
// DAFTAR LAPORAN ADMIN
// ======================================================

export async function getAdminReportsPaginated(
  page = 1,
  limit = 5,
  statuses: ReportStatus[] = []
): Promise<PaginatedReports> {
  if (statuses.length === 0) {
    throw new Error('Status laporan wajib ditentukan.')
  }

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    statuses: statuses.join(','),
  })

  const response = await fetch(
    `${API_URL}/reports/admin?${params.toString()}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  )

  const result = await readResponse<ReportData[]>(response)

  return toPaginatedReports(result, page, limit)
}

// ======================================================
// DAFTAR PENANGANAN KHUSUS ADMIN
// ======================================================

export async function getAdminAssignmentsPaginated(
  bucket: AssignmentBucket = 'all',
  page = 1,
  limit = 8
): Promise<PaginatedReports> {
  const params = new URLSearchParams({
    bucket,
    page: String(page),
    limit: String(limit),
  })

  const response = await fetch(
    `${API_URL}/reports/admin/assignments?${params.toString()}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  )

  const result = await readResponse<ReportData[]>(response)

  return toPaginatedReports(result, page, limit)
}

// ======================================================
// DAFTAR PENUGASAN KHUSUS PETUGAS
// ======================================================

export async function getMyAssignmentsPaginated(
  bucket: AssignmentBucket = 'active',
  page = 1,
  limit = 5
): Promise<PaginatedReports> {
  const params = new URLSearchParams({
    bucket,
    page: String(page),
    limit: String(limit),
  })

  const response = await fetch(
    `${API_URL}/reports/my-assignments?${params.toString()}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  )

  const result = await readResponse<ReportData[]>(response)

  return toPaginatedReports(result, page, limit)
}

// ======================================================
// PETUGAS: TERIMA ATAU TOLAK PENUGASAN
// ======================================================

export async function respondToAssignment(
  reportId: string,
  decision: 'DITERIMA' | 'DITOLAK',
  rejectionReason?: string
): Promise<ReportData> {
  const response = await fetch(
    `${API_URL}/reports/${reportId}/assignment-response`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        decision,
        ...(decision === 'DITOLAK'
          ? { rejection_reason: rejectionReason?.trim() }
          : {}),
      }),
    }
  )

  return (await readResponse<ReportData>(response)).data
}

// ======================================================
// ADMIN: TUGASKAN ULANG LAPORAN YANG DITOLAK PETUGAS
// ======================================================

export async function reassignRejectedReport(
  reportId: string,
  assignedTo: number
): Promise<ReportData> {
  const response = await fetch(
    `${API_URL}/reports/${reportId}/reassign`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        assigned_to: assignedTo,
      }),
    }
  )

  return (await readResponse<ReportData>(response)).data
}

// ======================================================
// FUNGSI LAPORAN
// ======================================================

export async function getReports(): Promise<ReportData[]> {
  return (await getReportsPaginated(1, 5)).reports
}

export async function getReportStats(): Promise<ReportStatistics> {
  const response = await fetch(`${API_URL}/reports/stats`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  return (await readResponse<ReportStatistics>(response)).data
}

export async function getReportById(
  id: string
): Promise<ReportData> {
  const response = await fetch(`${API_URL}/reports/${id}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  return (await readResponse<ReportData>(response)).data
}

// ======================================================
// PERUBAHAN STATUS LAPORAN
// ======================================================

export async function updateReportStatus(
  id: string,
  status: ReportStatus,
  rejection_reason?: string,
  cancellation_reason?: string
): Promise<ReportData> {
  const response = await fetch(`${API_URL}/reports/${id}/status`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      status,
      ...(rejection_reason ? { rejection_reason } : {}),
      ...(cancellation_reason
        ? { cancellation_reason }
        : {}),
    }),
  })

  return (await readResponse<ReportData>(response)).data
}

// ======================================================
// PENUGASAN PERTAMA OLEH ADMIN
// ======================================================

export async function assignReport(
  id: string,
  assigned_to: number
): Promise<ReportData> {
  const response = await fetch(`${API_URL}/reports/${id}/assign`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ assigned_to }),
  })

  return (await readResponse<ReportData>(response)).data
}

// ======================================================
// FOTO PROGRES DAN PENYELESAIAN
// ======================================================

export async function uploadReportPhoto(
  reportId: string,
  photo: File,
  photoType: ReportPhotoType,
  completionDescription?: string
): Promise<ReportPhoto> {
  const formData = new FormData()

  formData.append('photo', photo)
  formData.append('photo_type', photoType)

  if (completionDescription) {
    formData.append(
      'completion_description',
      completionDescription
    )
  }

  const response = await fetch(
    `${API_URL}/reports/${reportId}/photos`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${getToken()}`,
      },
      body: formData,
    }
  )

  return (await readResponse<ReportPhoto>(response)).data
}

export async function getReportPhotos(
  reportId: string
): Promise<ReportPhoto[]> {
  const response = await fetch(
    `${API_URL}/reports/${reportId}/photos`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  )

  return (await readResponse<ReportPhoto[]>(response)).data
}
