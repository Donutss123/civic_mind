
import { useCallback, useEffect, useState } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  MapPin,
  RefreshCw,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { useConfirmDialog } from '../../components/ConfirmDialog'
import {
  assignReport,
  getAdminReportsPaginated,
  getPetugas,
  updateReportStatus,
  type Petugas,
  type ReportData,
  type ReportPagination,
  type ReportStatus,
} from '../../services/report'

const PAGE_SIZE = 5

const FILTER_STATUSES: ReportStatus[] = [
  'BARU',
  'TERVERIFIKASI',
]

const emptyPagination: ReportPagination = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
}

function statusClass(status: ReportStatus) {
  return `admin-status-v2 status-${status.toLowerCase()}`
}

function dateLabel(value: string) {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Tanggal tidak tersedia'
    : date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
}

export default function VerifikasiLaporan() {
  const { confirm, dialog } = useConfirmDialog()

  const [reports, setReports] = useState<ReportData[]>([])
  const [petugas, setPetugas] = useState<Petugas[]>([])

  const [pagination, setPagination] =
    useState<ReportPagination>(emptyPagination)

  const [page, setPage] = useState(1)

  const [selectedPetugas, setSelectedPetugas] =
    useState<Record<string, string>>({})

  const [rejectionTarget, setRejectionTarget] =
    useState<string | null>(null)

  const [rejectionReason, setRejectionReason] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const result = await getAdminReportsPaginated(
        page,
        PAGE_SIZE,
        FILTER_STATUSES
      )

      setReports(result.reports)
      setPagination(result.pagination)

      if (result.pagination.page !== page) {
        setPage(result.pagination.page)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat antrean verifikasi.'
      )
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    void loadReports()
  }, [loadReports])

  useEffect(() => {
    getPetugas()
      .then(setPetugas)
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat daftar petugas.'
        )
      })
  }, [])

  const refresh = async () => {
    await loadReports()
  }

  // ==================== VERIFIKASI ====================

  const verify = async (id: string) => {
    const accepted = await confirm({
      title: 'Verifikasi laporan?',
      description: `Kamu akan memverifikasi laporan #${id}. Pastikan data dan bukti laporan sudah diperiksa.`,
      confirmText: 'Ya, verifikasi',
      tone: 'success',
    })

    if (!accepted) return

    setSaving(true)
    setError('')
    setNotice('')

    try {
      await updateReportStatus(id, 'TERVERIFIKASI')

      setNotice(
        `Laporan #${id} berhasil diverifikasi.`
      )

      await loadReports()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memverifikasi laporan.'
      )
    } finally {
      setSaving(false)
    }
  }

  // ==================== PENOLAKAN ====================

  const reject = async (id: string) => {
    if (rejectionReason.trim().length < 5) {
      setError('Alasan penolakan minimal 5 karakter.')
      return
    }

    const accepted = await confirm({
      title: 'Tolak laporan ini?',
      description: `Laporan #${id} akan ditolak. Alasan penolakan: "${rejectionReason.trim()}". Tindakan ini akan tercatat pada riwayat laporan warga.`,
      confirmText: 'Ya, tolak laporan',
      tone: 'danger',
    })

    if (!accepted) return

    setSaving(true)
    setError('')
    setNotice('')

    try {
      await updateReportStatus(
        id,
        'DITOLAK',
        rejectionReason.trim()
      )

      setNotice(`Laporan #${id} berhasil ditolak.`)

      setRejectionTarget(null)
      setRejectionReason('')

      await loadReports()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menolak laporan.'
      )
    } finally {
      setSaving(false)
    }
  }

  // ==================== PENUGASAN ====================

  const assign = async (id: string) => {
    const officerId = selectedPetugas[id]

    if (!officerId) {
      setError('Pilih petugas terlebih dahulu.')
      return
    }

    const officerName =
      petugas.find(
        (person) => String(person.id) === officerId
      )?.name || 'petugas terpilih'

    const accepted = await confirm({
      title: 'Tugaskan laporan?',
      description: `Laporan #${id} akan diberikan kepada ${officerName} untuk ditangani.`,
      confirmText: 'Ya, tugaskan',
      tone: 'primary',
    })

    if (!accepted) return

    setSaving(true)
    setError('')
    setNotice('')

    try {
      await assignReport(id, Number(officerId))

      setNotice(`Laporan #${id} berhasil ditugaskan.`)

      await loadReports()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menugaskan laporan.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout
      title="Verifikasi Laporan"
      subtitle="Periksa detail laporan warga sebelum melakukan verifikasi, penolakan, atau penugasan."
    >
      <section className="admin-panel-v2">
        <div className="admin-panel-heading-v2">
          <div>
            <h2>Antrean Verifikasi dan Penugasan</h2>
            <p>
              {pagination.total} laporan membutuhkan tindakan admin.
            </p>
          </div>

          <button
            className="admin-button-v2"
            type="button"
            onClick={refresh}
            disabled={loading || saving}
          >
            <RefreshCw size={15} />
            Perbarui
          </button>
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
            Memuat laporan...
          </div>
        ) : reports.length === 0 ? (
          <div className="admin-empty-v2">
            Tidak ada laporan yang perlu diverifikasi atau ditugaskan.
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

                    <span className={statusClass(report.status)}>
                      {report.status}
                    </span>
                  </div>

                  <h3>{report.title}</h3>

                  <div className="admin-report-meta-v2">
                    <span>
                      {report.category_name ||
                        'Kategori tidak tersedia'}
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

                  <div className="admin-report-actions-v2">
                    <Link
                      className="admin-button-v2 admin-detail-link-v2"
                      to={`/admin/laporan/${report.id}`}
                    >
                      <ArrowUpRight size={14} />
                      Lihat Detail
                    </Link>

                    {report.status === 'BARU' &&
                      rejectionTarget !== report.id && (
                        <>
                          <button
                            className="admin-button-v2 primary"
                            type="button"
                            disabled={saving}
                            onClick={() => void verify(report.id)}
                          >
                            <Check size={14} />
                            Verifikasi
                          </button>

                          <button
                            className="admin-button-v2 danger"
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              setRejectionTarget(report.id)
                              setRejectionReason('')
                              setError('')
                            }}
                          >
                            <X size={14} />
                            Tolak
                          </button>
                        </>
                      )}
                  </div>

                  {report.status === 'BARU' &&
                    rejectionTarget === report.id && (
                      <div>
                        <textarea
                          className="admin-textarea-v2"
                          value={rejectionReason}
                          onChange={(event) =>
                            setRejectionReason(event.target.value)
                          }
                          placeholder="Tuliskan alasan penolakan (minimal 5 karakter)"
                        />

                        <div className="admin-report-actions-v2">
                          <button
                            className="admin-button-v2 danger"
                            type="button"
                            disabled={saving}
                            onClick={() => void reject(report.id)}
                          >
                            Konfirmasi Tolak
                          </button>

                          <button
                            className="admin-button-v2"
                            type="button"
                            disabled={saving}
                            onClick={() => setRejectionTarget(null)}
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    )}

                  {report.status === 'TERVERIFIKASI' && (
                    <div className="admin-form-row-v2">
                      <select
                        className="admin-select-v2"
                        value={selectedPetugas[report.id] || ''}
                        onChange={(event) =>
                          setSelectedPetugas((old) => ({
                            ...old,
                            [report.id]: event.target.value,
                          }))
                        }
                      >
                        <option value="">
                          Pilih petugas penanganan...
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
                        className="admin-button-v2 primary"
                        type="button"
                        disabled={
                          saving || !selectedPetugas[report.id]
                        }
                        onClick={() => void assign(report.id)}
                      >
                        <Check size={14} />
                        Tugaskan
                      </button>

                      {petugas.length === 0 && (
                        <span className="admin-hint-v2">
                          Belum ada petugas terdaftar.
                        </span>
                      )}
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
              className="admin-button-v2"
              type="button"
              disabled={page <= 1 || loading || saving}
              onClick={() =>
                setPage((value) => Math.max(1, value - 1))
              }
            >
              <ChevronLeft size={15} />
              Sebelumnya
            </button>

            <button
              className="admin-button-v2"
              type="button"
              disabled={
                page >= (pagination.totalPages || 1) ||
                loading ||
                saving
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
