
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  Clock3,
  CheckCircle2,
  TrendingUp,
  MapPin,
  CalendarDays,
  ArrowUpRight,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  ClipboardCheck,
  ClipboardList,
} from 'lucide-react'

import {
  getMyAssignmentsPaginated,
  getReportStats,
  respondToAssignment,
  type ReportData,
  type ReportPagination,
} from '../../services/report'

import { useConfirmDialog } from '../../components/ConfirmDialog'
import PetugasLayout from './PetugasLayout'
import './DashboardPetugas.css'
import './DashboardPetugasPages.css'
import './AssignmentWorkflow.css'

const ITEMS_PER_PAGE = 5

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Tanggal tidak tersedia'
  }

  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function StatCard({
  title,
  value,
  description,
  icon,
  color,
}: {
  title: string
  value: number | string
  description: string
  icon: ReactNode
  color: string
}) {
  return (
    <article className="admin-stat-card">
      <div className={`admin-stat-icon ${color}`}>
        {icon}
      </div>

      <div className="admin-stat-info">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
    </article>
  )
}

export default function DashboardPetugas() {
  const { confirm, dialog } = useConfirmDialog()

  const [pendingReports, setPendingReports] =
    useState<ReportData[]>([])

  const [pagination, setPagination] = useState<ReportPagination>({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 1,
  })

  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    active: 0,
    completed: 0,
  })

  const [currentPage, setCurrentPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)

  const [savingId, setSavingId] = useState<string | null>(null)

  const [rejectionReasons, setRejectionReasons] =
    useState<Record<string, string>>({})

  const [rejectionTargets, setRejectionTargets] =
    useState<Record<string, boolean>>({})

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // =====================================================
  // AMBIL RINGKASAN DAN PENUGASAN MENUNGGU RESPONS
  // =====================================================

  const loadDashboard = async (page = currentPage) => {
    setIsLoading(true)
    setErrorMessage('')

    try {
      const [
        pendingResult,
        activeResult,
        completedResult,
        statsResult,
      ] = await Promise.all([
        getMyAssignmentsPaginated(
          'pending',
          page,
          ITEMS_PER_PAGE,
        ),

        getMyAssignmentsPaginated('active', 1, 1),

        getMyAssignmentsPaginated('completed', 1, 1),

        getReportStats(),
      ])

      setPendingReports(pendingResult.reports)
      setPagination(pendingResult.pagination)

      setSummary({
        total: statsResult.summary.total,
        pending: pendingResult.pagination.total,
        active: activeResult.pagination.total,
        completed: completedResult.pagination.total,
      })

      if (pendingResult.pagination.page !== page) {
        setCurrentPage(pendingResult.pagination.page)
      }
    } catch (error) {
      console.error('DASHBOARD PETUGAS ERROR:', error)

      setPendingReports([])

      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data dashboard petugas.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard(currentPage)
  }, [currentPage])

  // =====================================================
  // TERIMA PENUGASAN
  // =====================================================

  const handleAcceptAssignment = async (report: ReportData) => {
    const accepted = await confirm({
      title: 'Terima penugasan?',
      description:
        `Kamu akan menerima laporan #${report.id} "${report.title}". ` +
        'Setelah diterima, kamu bertanggung jawab untuk menindaklanjuti laporan ini.',
      confirmText: 'Ya, terima tugas',
      tone: 'success',
    })

    if (!accepted) return

    try {
      setSavingId(report.id)
      setErrorMessage('')
      setSuccessMessage('')

      await respondToAssignment(report.id, 'DITERIMA')

      setSuccessMessage(
        `Penugasan laporan #${report.id} berhasil diterima. Tugas dapat dilihat di halaman Daftar Tugas.`,
      )

      await loadDashboard(currentPage)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menerima penugasan.',
      )
    } finally {
      setSavingId(null)
    }
  }

  // =====================================================
  // TOLAK PENUGASAN
  // =====================================================

  const handleRejectAssignment = async (report: ReportData) => {
    const reason = (
      rejectionReasons[report.id] || ''
    ).trim()

    if (reason.length < 5) {
      setErrorMessage(
        'Alasan penolakan penugasan minimal 5 karakter.',
      )
      return
    }

    const accepted = await confirm({
      title: 'Tolak penugasan ini?',
      description:
        `Kamu akan menolak laporan #${report.id}. ` +
        `Alasan: "${reason}". Admin akan menerima alasan ini untuk penugasan ulang.`,
      confirmText: 'Ya, tolak tugas',
      tone: 'danger',
    })

    if (!accepted) return

    try {
      setSavingId(report.id)
      setErrorMessage('')
      setSuccessMessage('')

      await respondToAssignment(
        report.id,
        'DITOLAK',
        reason,
      )

      setSuccessMessage(
        `Penugasan laporan #${report.id} berhasil ditolak. Admin akan melakukan penugasan ulang.`,
      )

      setRejectionTargets(previous => ({
        ...previous,
        [report.id]: false,
      }))

      setRejectionReasons(previous => ({
        ...previous,
        [report.id]: '',
      }))

      await loadDashboard(currentPage)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menolak penugasan.',
      )
    } finally {
      setSavingId(null)
    }
  }

  // =====================================================
  // PAGINATION
  // =====================================================

  const hasPreviousPage = currentPage > 1
  const hasNextPage = currentPage < pagination.totalPages

  const handlePreviousPage = () => {
    if (hasPreviousPage && !isLoading) {
      setCurrentPage(previous => previous - 1)
    }
  }

  const handleNextPage = () => {
    if (hasNextPage && !isLoading) {
      setCurrentPage(previous => previous + 1)
    }
  }

  return (
    <PetugasLayout
      title="Dashboard Petugas"
      subtitle="Pantau ringkasan pekerjaan dan respons penugasan baru dari admin."
    >
      {errorMessage && (
        <div
          className="petugas-message petugas-error"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          className="petugas-message petugas-success"
          role="status"
        >
          {successMessage}
        </div>
      )}

      {/* RINGKASAN */}
      <section className="admin-stats">
        <StatCard
          title="Total Laporan"
          value={isLoading ? '—' : summary.total}
          description="Semua laporan yang ditugaskan"
          icon={<FileText size={21} />}
          color="admin-stat-green"
        />

        <StatCard
          title="Menunggu Respons"
          value={isLoading ? '—' : summary.pending}
          description="Perlu diterima atau ditolak"
          icon={<Clock3 size={21} />}
          color="admin-stat-orange"
        />

        <StatCard
          title="Daftar Tugas Aktif"
          value={isLoading ? '—' : summary.active}
          description="Penugasan yang sudah diterima"
          icon={<TrendingUp size={21} />}
          color="admin-stat-blue"
        />

        <StatCard
          title="Tugas Selesai"
          value={isLoading ? '—' : summary.completed}
          description="Pekerjaan yang telah selesai"
          icon={<CheckCircle2 size={21} />}
          color="admin-stat-purple"
        />
      </section>

      {/* LINK HALAMAN TUGAS */}
      <section className="petugas-quick-links">
        <Link to="/petugas/tugas">
          <span className="petugas-quick-link-icon">
            <ClipboardList size={20} />
          </span>

          <span>
            <strong>Daftar Tugas</strong>
            <small>Lihat dan lanjutkan pekerjaan aktif</small>
          </span>

          <ArrowUpRight size={17} />
        </Link>

        <Link to="/petugas/tugas-selesai">
          <span className="petugas-quick-link-icon">
            <CheckCircle2 size={20} />
          </span>

          <span>
            <strong>Tugas Selesai</strong>
            <small>Lihat riwayat pekerjaan yang selesai</small>
          </span>

          <ArrowUpRight size={17} />
        </Link>
      </section>

      {/* PENUGASAN MENUNGGU RESPONS */}
      <section className="admin-panel admin-recent-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Menunggu Konfirmasi Petugas</h2>
            <p>
              Penugasan baru yang membutuhkan keputusan kamu.
            </p>
          </div>

          <button
            type="button"
            className="petugas-refresh-button"
            onClick={() => void loadDashboard(currentPage)}
            disabled={isLoading}
          >
            <RefreshCw size={15} />
            Muat Ulang
          </button>
        </div>

        <div className="admin-report-list">
          {isLoading ? (
            <div className="petugas-assignment-empty">
              <p>Memuat penugasan...</p>
            </div>
          ) : pendingReports.length === 0 ? (
            <div className="petugas-assignment-empty">
              <ClipboardCheck size={30} />

              <strong>Tidak ada penugasan baru</strong>

              <p>
                Semua penugasan baru sudah direspons.
                Penugasan berikutnya akan muncul di halaman ini.
              </p>
            </div>
          ) : (
            pendingReports.map(report => (
              <article
                className="admin-report-card"
                key={report.id}
              >
                <div className="admin-report-icon">
                  <FileText size={21} />
                </div>

                <div className="admin-report-info">
                  <div className="admin-report-meta">
                    <span>#{report.id}</span>

                    <span className="admin-status admin-status-new">
                      Menunggu Respons
                    </span>
                  </div>

                  <h3>{report.title}</h3>

                  <div className="admin-report-details">
                    <span>
                      {report.category_name || 'Kategori'}
                    </span>

                    <span>
                      <MapPin size={13} />
                      {report.location}
                    </span>

                    <span>
                      <CalendarDays size={13} />
                      {formatDate(report.created_at)}
                    </span>
                  </div>

                  <p className="petugas-description">
                    {report.description}
                  </p>

                  <div className="petugas-assignment-actions">
                    {!rejectionTargets[report.id] ? (
                      <>
                        <button
                          type="button"
                          className="petugas-action-button petugas-start"
                          disabled={savingId === report.id}
                          onClick={() =>
                            void handleAcceptAssignment(report)
                          }
                        >
                          <Check size={16} />
                          Terima Penugasan
                        </button>

                        <button
                          type="button"
                          className="petugas-action-button petugas-reject"
                          disabled={savingId === report.id}
                          onClick={() => {
                            setRejectionTargets(previous => ({
                              ...previous,
                              [report.id]: true,
                            }))

                            setErrorMessage('')
                          }}
                        >
                          <X size={16} />
                          Tolak Penugasan
                        </button>

                        <Link
                          to={`/petugas/laporan/${report.id}`}
                          className="petugas-detail-link"
                        >
                          Lihat Detail
                          <ArrowUpRight size={15} />
                        </Link>
                      </>
                    ) : (
                      <div className="petugas-rejection-panel">
                        <label htmlFor={`reason-${report.id}`}>
                          Alasan menolak penugasan
                        </label>

                        <textarea
                          id={`reason-${report.id}`}
                          value={rejectionReasons[report.id] || ''}
                          maxLength={2000}
                          rows={3}
                          disabled={savingId === report.id}
                          onChange={event =>
                            setRejectionReasons(previous => ({
                              ...previous,
                              [report.id]: event.target.value,
                            }))
                          }
                          placeholder="Contoh: Lokasi terlalu jauh, sedang menangani tugas lain, atau kendala lainnya..."
                        />

                        <small>
                          {(rejectionReasons[report.id] || '').trim().length}
                          /2000 karakter. Minimal 5 karakter.
                        </small>

                        <div className="petugas-rejection-actions">
                          <button
                            type="button"
                            className="petugas-action-button petugas-reject"
                            disabled={savingId === report.id}
                            onClick={() =>
                              void handleRejectAssignment(report)
                            }
                          >
                            {savingId === report.id
                              ? 'Memproses...'
                              : 'Konfirmasi Penolakan'}
                          </button>

                          <button
                            type="button"
                            className="petugas-action-button petugas-cancel"
                            disabled={savingId === report.id}
                            onClick={() =>
                              setRejectionTargets(previous => ({
                                ...previous,
                                [report.id]: false,
                              }))
                            }
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        {!isLoading && pagination.totalPages > 1 && (
          <div className="petugas-pagination">
            <span className="petugas-pagination-info">
              Halaman {currentPage} dari {pagination.totalPages}
              <span className="petugas-pagination-total">
                {' '}· {pagination.total} penugasan
              </span>
            </span>

            <div className="petugas-pagination-controls">
              <button
                type="button"
                className="petugas-pagination-button"
                onClick={handlePreviousPage}
                disabled={!hasPreviousPage}
              >
                <ChevronLeft size={17} />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                className="petugas-pagination-button"
                onClick={handleNextPage}
                disabled={!hasNextPage}
              >
                <span>Berikutnya</span>
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="admin-bottom-note">
        <div className="admin-note-icon">
          <CheckCircle2 size={21} />
        </div>

        <div>
          <strong>Informasi penugasan</strong>
          <p>
            Petugas harus menerima penugasan sebelum dapat
            memulai pengerjaan. Penugasan yang ditolak akan
            dikirim kepada admin untuk ditugaskan ulang.
          </p>
        </div>
      </section>

      {dialog}
    </PetugasLayout>
  )
}
