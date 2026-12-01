
import { useCallback, useEffect, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  MapPin,
  RefreshCw,
  UserRound,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import AdminLayout from './AdminLayout'

import {
  getAdminAssignmentsPaginated,
  getPetugas,
  reassignRejectedReport,
  type AssignmentBucket,
  type Petugas,
  type ReportData,
  type ReportPagination,
} from '../../services/report'

import { useConfirmDialog } from '../../components/ConfirmDialog'
import './DaftarPenanganan.css'

const PAGE_SIZE = 8

// Tab admin hanya untuk laporan yang belum selesai.
const buckets: {
  key: AssignmentBucket
  label: string
  description: string
}[] = [
  {
    key: 'all',
    label: 'Semua Penanganan',
    description: 'Semua laporan yang masih dalam proses penugasan atau pengerjaan.',
  },
  {
    key: 'pending',
    label: 'Menunggu Respons',
    description: 'Penugasan yang belum diterima atau ditolak oleh petugas.',
  },
  {
    key: 'rejected',
    label: 'Ditolak Petugas',
    description: 'Penugasan yang perlu diberikan ulang kepada petugas lain.',
  },
  {
    key: 'active',
    label: 'Sedang Dikerjakan',
    description: 'Laporan yang sedang ditangani oleh petugas.',
  },
]

const initialPagination: ReportPagination = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
}

function dateLabel(value: string) {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Tanggal tidak tersedia'
    : date.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
}

function reportStatusLabel(status: string) {
  const labels: Record<string, string> = {
    DITUGASKAN: 'Menunggu Penanganan',
    DITANGANI: 'Sedang Dikerjakan',
  }

  return labels[status] || status
}

function assignmentStatusLabel(status?: string | null) {
  switch (status) {
    case 'MENUNGGU':
      return 'Menunggu Respons'
    case 'DITERIMA':
      return 'Diterima Petugas'
    case 'DITOLAK':
      return 'Ditolak Petugas'
    default:
      return 'Belum Ditugaskan'
  }
}

function assignmentStatusClass(status?: string | null) {
  switch (status) {
    case 'MENUNGGU':
      return 'handling-status-waiting'
    case 'DITERIMA':
      return 'handling-status-accepted'
    case 'DITOLAK':
      return 'handling-status-rejected'
    default:
      return 'handling-status-neutral'
  }
}

export default function DaftarPenanganan() {
  const { confirm, dialog } = useConfirmDialog()

  const [bucket, setBucket] = useState<AssignmentBucket>('all')
  const [reports, setReports] = useState<ReportData[]>([])
  const [petugas, setPetugas] = useState<Petugas[]>([])

  const [selectedPetugas, setSelectedPetugas] =
    useState<Record<string, string>>({})

  const [pagination, setPagination] =
    useState<ReportPagination>(initialPagination)

  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const selectedBucket =
    buckets.find((item) => item.key === bucket) ?? buckets[0]

  // ==================== AMBIL DAFTAR PENANGANAN ====================

  const loadAssignments = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const result = await getAdminAssignmentsPaginated(
        bucket,
        page,
        PAGE_SIZE
      )

      // Pengaman tambahan di frontend:
      // laporan SELESAI tidak ditampilkan di halaman ini.
      const unfinishedReports = result.reports.filter(
        (report) => report.status !== 'SELESAI'
      )

      setReports(unfinishedReports)
      setPagination(result.pagination)

      if (result.pagination.page !== page) {
        setPage(result.pagination.page)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil daftar penanganan.'
      )
    } finally {
      setLoading(false)
    }
  }, [bucket, page])

  useEffect(() => {
    void loadAssignments()
  }, [loadAssignments])

  // ==================== AMBIL DAFTAR PETUGAS ====================

  useEffect(() => {
    getPetugas()
      .then(setPetugas)
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal mengambil daftar petugas.'
        )
      })
  }, [])

  // ==================== GANTI TAB ====================

  const changeBucket = (nextBucket: AssignmentBucket) => {
    if (nextBucket === 'completed') return
    if (nextBucket === bucket) return

    setBucket(nextBucket)
    setPage(1)
    setError('')
    setNotice('')
  }

  // ==================== TUGASKAN ULANG ====================

  const reassign = async (report: ReportData) => {
    const officerId = selectedPetugas[report.id]

    if (!officerId) {
      setError('Pilih petugas baru terlebih dahulu.')
      return
    }

    const officerName =
      petugas.find(
        (person) => String(person.id) === officerId
      )?.name || 'petugas terpilih'

    const accepted = await confirm({
      title: 'Tugaskan ulang laporan?',
      description:
        `Laporan #${report.id} akan ditugaskan ulang kepada ${officerName}. ` +
        'Petugas tersebut harus menerima atau menolak penugasan baru ini.',
      confirmText: 'Ya, tugaskan ulang',
      tone: 'primary',
    })

    if (!accepted) return

    try {
      setSavingId(report.id)
      setError('')
      setNotice('')

      await reassignRejectedReport(
        report.id,
        Number(officerId)
      )

      setNotice(
        `Laporan #${report.id} berhasil ditugaskan ulang kepada ${officerName}.`
      )

      setSelectedPetugas((previous) => {
        const next = { ...previous }
        delete next[report.id]
        return next
      })

      await loadAssignments()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal melakukan penugasan ulang.'
      )
    } finally {
      setSavingId(null)
    }
  }

  return (
    <AdminLayout
      title="Daftar Penanganan"
      subtitle="Pantau petugas yang menerima tugas, laporan yang sedang dikerjakan, dan penugasan yang perlu diberikan ulang."
    >
      <section className="admin-panel-v2">
        <div className="admin-toolbar-v2">
          <div className="admin-tabs-v2">
            {buckets.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`admin-tab-v2 ${
                  bucket === item.key ? 'active' : ''
                }`}
                onClick={() => changeBucket(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="admin-button-v2"
            onClick={() => void loadAssignments()}
            disabled={loading || savingId !== null}
          >
            <RefreshCw size={15} />
            Perbarui
          </button>
        </div>

        <div className="admin-panel-heading-v2">
          <div>
            <h2>{selectedBucket.label}</h2>
            <p>{selectedBucket.description}</p>
          </div>

          <span className="admin-panel-tag-v2">
            {pagination.total} laporan
          </span>
        </div>

        {error && (
          <div className="admin-error-v2" role="alert">
            {error}
          </div>
        )}

        {notice && (
          <div className="admin-success-v2" role="status">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="admin-empty-v2">
            Memuat daftar penanganan...
          </div>
        ) : reports.length === 0 ? (
          <div className="admin-empty-v2">
            <ClipboardCheck size={28} />
            <p>
              Tidak ada laporan yang masih dalam proses penanganan.
            </p>
          </div>
        ) : (
          <div className="admin-list-v2">
            {reports.map((report) => (
              <article
                className="admin-report-card-v2"
                key={report.id}
              >
                <div className="admin-report-icon-v2">
                  <FileText size={21} />
                </div>

                <div className="admin-report-body-v2">
                  <div className="admin-report-top-v2">
                    <span>#{report.id}</span>

                    <span
                      className={`admin-status-v2 status-${report.status.toLowerCase()}`}
                    >
                      {reportStatusLabel(report.status)}
                    </span>

                    <span
                      className={`handling-status ${assignmentStatusClass(
                        report.assignment_status
                      )}`}
                    >
                      {assignmentStatusLabel(report.assignment_status)}
                    </span>
                  </div>

                  <h3>{report.title}</h3>

                  <div className="admin-report-meta-v2">
                    <span>
                      {report.category_name || 'Kategori tidak tersedia'}
                    </span>

                    <span>
                      <MapPin size={13} />
                      {report.location}
                    </span>

                    <span>
                      <CalendarDays size={13} />
                      {dateLabel(report.created_at)}
                    </span>
                  </div>

                  <div className="handling-assignee">
                    <div className="handling-assignee-icon">
                      <UserRound size={17} />
                    </div>

                    <div>
                      <small>Petugas yang ditugaskan</small>
                      <strong>
                        {report.assigned_to_name ||
                          `ID Petugas: ${report.assigned_to}`}
                      </strong>
                    </div>
                  </div>

                  {report.assignment_responded_at && (
                    <p className="handling-response-time">
                      Respons pada {dateLabel(report.assignment_responded_at)}
                    </p>
                  )}

                  {report.assignment_status === 'DITOLAK' && (
                    <div className="handling-rejection-note">
                      <div className="handling-rejection-heading">
                        <XCircle size={16} />
                        Alasan penolakan petugas
                      </div>

                      <p>
                        {report.assignment_response_note ||
                          'Petugas menolak penugasan tanpa memberikan catatan.'}
                      </p>
                    </div>
                  )}

                  {report.assignment_status === 'DITERIMA' && (
                    <div className="handling-accepted-note">
                      <CheckCircle2 size={16} />
                      Penugasan sudah diterima oleh petugas.
                    </div>
                  )}

                  <div className="handling-card-actions">
                    <Link
                      className="admin-button-v2"
                      to={`/admin/laporan/${report.id}`}
                    >
                      Lihat Detail Laporan
                    </Link>
                  </div>

                  {report.assignment_status === 'DITOLAK' && (
                    <div className="handling-reassign-panel">
                      <h4>Penugasan Ulang</h4>

                      <p>
                        Pilih petugas baru untuk melanjutkan laporan ini.
                      </p>

                      <div className="handling-reassign-row">
                        <select
                          className="admin-select-v2"
                          value={selectedPetugas[report.id] || ''}
                          disabled={savingId === report.id}
                          onChange={(event) =>
                            setSelectedPetugas((previous) => ({
                              ...previous,
                              [report.id]: event.target.value,
                            }))
                          }
                        >
                          <option value="">
                            Pilih petugas baru...
                          </option>

                          {petugas.map((person) => (
                            <option
                              key={person.id}
                              value={person.id}
                            >
                              {person.name}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className="admin-button-v2 primary"
                          disabled={
                            savingId === report.id ||
                            !selectedPetugas[report.id]
                          }
                          onClick={() => void reassign(report)}
                        >
                          {savingId === report.id
                            ? 'Memproses...'
                            : 'Tugaskan Ulang'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="admin-pagination-v2">
          <span>
            Halaman {page} dari {pagination.totalPages || 1}
            {' · '}Total {pagination.total} laporan
          </span>

          <div className="admin-pagination-actions-v2">
            <button
              type="button"
              className="admin-button-v2"
              disabled={page <= 1 || loading}
              onClick={() =>
                setPage((value) => Math.max(1, value - 1))
              }
            >
              <ChevronLeft size={15} />
              Sebelumnya
            </button>

            <button
              type="button"
              className="admin-button-v2"
              disabled={
                page >= (pagination.totalPages || 1) ||
                loading
              }
              onClick={() =>
                setPage((value) =>
                  Math.min(
                    pagination.totalPages || 1,
                    value + 1
                  )
                )
              }
            >
              Berikutnya
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {dialog}
    </AdminLayout>
  )
}
