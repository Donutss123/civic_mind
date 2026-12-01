
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  LogOut,
  Bell,
  Leaf,
  Clock3,
  CheckCircle2,
  TrendingUp,
  MapPin,
  CalendarDays,
  ArrowUpRight,
  Menu,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  UserCheck,
  ClipboardCheck,
} from 'lucide-react'

import {
  clearSession,
  getCurrentUser,
  type AuthUser,
} from '../../services/auth'

import {
  getMyAssignmentsPaginated,
  getReportStats,
  respondToAssignment,
  type AssignmentBucket,
  type ReportData,
  type ReportPagination,
  type ReportStatistics,
} from '../../services/report'

import { useConfirmDialog } from '../../components/ConfirmDialog'
import './DashboardPetugas.css'
import './AssignmentWorkflow.css'

const ITEMS_PER_PAGE = 5

const taskTabs: {
  key: AssignmentBucket
  label: string
  description: string
}[] = [
  {
    key: 'pending',
    label: 'Menunggu Konfirmasi',
    description: 'Penugasan baru yang membutuhkan keputusan petugas.',
  },
  {
    key: 'active',
    label: 'Tugas Aktif',
    description: 'Penugasan yang sudah diterima dan sedang diproses.',
  },
  {
    key: 'rejected',
    label: 'Ditolak',
    description: 'Penugasan yang sudah ditolak dan menunggu penugasan ulang admin.',
  },
  {
    key: 'completed',
    label: 'Tugas Selesai',
    description: 'Daftar laporan yang sudah diselesaikan.',
  },
]

function getStatusLabel(status: string) {
  switch (status) {
    case 'DITUGASKAN':
      return 'Menunggu Penanganan'
    case 'DITANGANI':
      return 'Sedang Ditangani'
    case 'SELESAI':
      return 'Selesai'
    default:
      return status
  }
}

function getStatusClass(status: string) {
  switch (status) {
    case 'DITUGASKAN':
      return 'admin-status-progress'
    case 'DITANGANI':
      return 'admin-status-progress'
    case 'SELESAI':
      return 'admin-status-done'
    default:
      return 'admin-status-new'
  }
}

function formatDate(date: string) {
  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Tanggal tidak tersedia'
  }

  return parsedDate.toLocaleDateString('id-ID', {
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
  icon: React.ReactNode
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

function DashboardPetugas() {
  const navigate = useNavigate()
  const { confirm, dialog } = useConfirmDialog()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [reports, setReports] = useState<ReportData[]>([])
  const [statistics, setStatistics] =
    useState<ReportStatistics | null>(null)

  const [pagination, setPagination] = useState<ReportPagination>({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 1,
  })

  const [currentPage, setCurrentPage] = useState(1)
  const [activeTab, setActiveTab] =
    useState<AssignmentBucket>('pending')

  const [isLoading, setIsLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [savingId, setSavingId] = useState<string | null>(null)

  const [rejectionReasons, setRejectionReasons] =
    useState<Record<string, string>>({})

  const [rejectionTargets, setRejectionTargets] =
    useState<Record<string, boolean>>({})

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // ==================== CEK SESI PETUGAS ====================

  useEffect(() => {
    let isMounted = true

    const fetchUser = async () => {
      try {
        const currentUser = await getCurrentUser()

        if (!isMounted) return

        if (!currentUser) {
          clearSession()
          navigate('/login', { replace: true })
          return
        }

        if (currentUser.role !== 'petugas') {
          navigate('/login', { replace: true })
          return
        }

        setUser(currentUser)
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil data pengguna.',
          )
        }
      }
    }

    void fetchUser()

    return () => {
      isMounted = false
    }
  }, [navigate])

  // ==================== AMBIL DATA TUGAS ====================

  const fetchDashboardData = async (
    page = currentPage,
    bucket: AssignmentBucket = activeTab,
  ) => {
    setIsLoading(true)
    setErrorMessage('')

    try {
      const [assignmentResult, statsResult] = await Promise.all([
        getMyAssignmentsPaginated(
          bucket,
          page,
          ITEMS_PER_PAGE,
        ),
        getReportStats(),
      ])

      setReports(assignmentResult.reports)
      setPagination(assignmentResult.pagination)
      setStatistics(statsResult)

      if (assignmentResult.pagination.page !== page) {
        setCurrentPage(assignmentResult.pagination.page)
      }
    } catch (error) {
      console.error('Gagal mengambil data dashboard petugas:', error)

      setReports([])
      setStatistics(null)

      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data dashboard.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void fetchDashboardData(currentPage, activeTab)
  }, [currentPage, activeTab])

  // ==================== RINGKASAN TUGAS ====================

  const totalReports = statistics?.summary.total ?? 0
  const waitingReports = statistics?.summary.ditugaskan ?? 0
  const processingReports = statistics?.summary.ditangani ?? 0
  const completedReports = statistics?.summary.selesai ?? 0

  const totalPages = pagination.totalPages
  const hasPreviousPage = currentPage > 1
  const hasNextPage = currentPage < totalPages

  const selectedTab =
    taskTabs.find((tab) => tab.key === activeTab) ?? taskTabs[0]

  // ==================== GANTI TAB ====================

  const handleTabChange = (tab: AssignmentBucket) => {
    if (tab === activeTab) return

    setActiveTab(tab)
    setCurrentPage(1)
    setErrorMessage('')
    setSuccessMessage('')
  }

  // ==================== TERIMA PENUGASAN ====================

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
        `Penugasan laporan #${report.id} berhasil diterima.`
      )

      await fetchDashboardData(currentPage, activeTab)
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

  // ==================== TOLAK PENUGASAN ====================

  const handleRejectAssignment = async (report: ReportData) => {
    const reason = (
      rejectionReasons[report.id] || ''
    ).trim()

    if (reason.length < 5) {
      setErrorMessage(
        'Alasan penolakan penugasan minimal 5 karakter.'
      )
      return
    }

    const accepted = await confirm({
      title: 'Tolak penugasan ini?',
      description:
        `Kamu akan menolak laporan #${report.id}. ` +
        `Alasan: "${reason}". ` +
        'Admin akan menerima alasan ini dan perlu menugaskan petugas lain.',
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
        `Penugasan laporan #${report.id} berhasil ditolak. Admin akan melakukan penugasan ulang.`
      )

      setRejectionTargets((previous) => ({
        ...previous,
        [report.id]: false,
      }))

      setRejectionReasons((previous) => ({
        ...previous,
        [report.id]: '',
      }))

      await fetchDashboardData(currentPage, activeTab)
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

  // ==================== PAGINATION ====================

  const handlePreviousPage = () => {
    if (hasPreviousPage && !isLoading) {
      setCurrentPage((previous) => previous - 1)
    }
  }

  const handleNextPage = () => {
    if (hasNextPage && !isLoading) {
      setCurrentPage((previous) => previous + 1)
    }
  }

  // ==================== LOGOUT ====================

  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  return (
    <div className="admin-layout petugas-layout">
      <aside className="admin-sidebar">
        <Link
          to="/petugas/dashboard"
          className="admin-brand"
        >
          <span className="admin-brand-icon">
            <Leaf size={22} />
          </span>
          <span>CivicMind</span>
        </Link>

        <div className="admin-sidebar-label">
          MENU PETUGAS
        </div>

        <nav className="admin-navigation">
          <Link
            to="/petugas/dashboard"
            className="admin-nav-item active"
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <a href="#daftar-tugas" className="admin-nav-item">
            <FileText size={19} />
            <span>Laporan Tugas</span>
          </a>
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-help-card">
            <div className="admin-help-icon">
              <Leaf size={20} />
            </div>

            <strong>Kerja nyata untuk lingkungan</strong>

            <p>
              Terima penugasan, tindak lanjuti laporan, dan
              bantu selesaikan permasalahan lingkungan.
            </p>
          </div>

          <button
            type="button"
            className="admin-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-mobile-menu-button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Buka navigasi"
          >
            <Menu size={21} />
          </button>

          <div className="admin-mobile-brand">
            <Leaf size={21} />
            <strong>CivicMind</strong>
          </div>

          <div className="admin-topbar-label">
            Panel Petugas
          </div>

          <div className="admin-topbar-right">
            <button
              type="button"
              className="admin-notification"
              aria-label="Notifikasi"
            >
              <Bell size={19} />
              <span />
            </button>

            <div className="admin-user">
              <div className="admin-avatar">
                {user?.name?.charAt(0).toUpperCase() || 'P'}
              </div>

              <div>
                <strong>{user?.name || 'Memuat petugas...'}</strong>
                <small>Petugas Lapangan</small>
              </div>
            </div>
          </div>
        </header>

        {mobileMenuOpen && (
          <nav className="admin-mobile-navigation">
            <Link to="/petugas/dashboard">Dashboard</Link>
            <a href="#daftar-tugas">Laporan Tugas</a>
            <button type="button" onClick={handleLogout}>
              Keluar
            </button>
          </nav>
        )}

        <div className="admin-content">
          <section className="admin-welcome">
            <div>
              <span className="admin-eyebrow">
                PANEL PETUGAS
              </span>

              <h1>Halo, {user?.name || 'Petugas'}! 👋</h1>

              <p>
                Periksa penugasan baru, tentukan apakah kamu
                dapat menerima tugas, dan pantau progres pekerjaan.
              </p>
            </div>

            <button
              type="button"
              className="petugas-refresh-button"
              onClick={() => void fetchDashboardData(currentPage, activeTab)}
              disabled={isLoading}
            >
              <RefreshCw size={16} />
              Muat Ulang
            </button>
          </section>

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

          <section className="admin-stats">
            <StatCard
              title="Total Laporan"
              value={isLoading ? '—' : totalReports}
              description="Semua laporan yang ditugaskan"
              icon={<FileText size={21} />}
              color="admin-stat-green"
            />

            <StatCard
              title="Menunggu Penanganan"
              value={isLoading ? '—' : waitingReports}
              description="Belum mulai dikerjakan"
              icon={<Clock3 size={21} />}
              color="admin-stat-orange"
            />

            <StatCard
              title="Sedang Diproses"
              value={isLoading ? '—' : processingReports}
              description="Sedang ditangani"
              icon={<TrendingUp size={21} />}
              color="admin-stat-blue"
            />

            <StatCard
              title="Selesai"
              value={isLoading ? '—' : completedReports}
              description="Tugas telah diselesaikan"
              icon={<CheckCircle2 size={21} />}
              color="admin-stat-purple"
            />
          </section>

          <section
            className="admin-panel admin-recent-panel"
            id="daftar-tugas"
          >
            <div className="admin-panel-heading">
              <div>
                <h2>{selectedTab.label}</h2>
                <p>{selectedTab.description}</p>
              </div>

              <span className="admin-view-all">
                {isLoading
                  ? 'Memuat...'
                  : `${pagination.total} laporan`}
              </span>
            </div>

            <div
              className="petugas-assignment-tabs"
              role="tablist"
              aria-label="Filter penugasan"
            >
              {taskTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  className={`petugas-assignment-tab ${
                    activeTab === tab.key ? 'active' : ''
                  }`}
                  onClick={() => handleTabChange(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              className="admin-report-list"
              role="tabpanel"
            >
              {isLoading ? (
                <p>Memuat daftar penugasan...</p>
              ) : reports.length === 0 ? (
                <div className="petugas-assignment-empty">
                  <ClipboardCheck size={28} />
                  <p>
                    {activeTab === 'pending'
                      ? 'Tidak ada penugasan baru yang menunggu konfirmasi.'
                      : activeTab === 'active'
                        ? 'Belum ada tugas aktif.'
                        : activeTab === 'rejected'
                          ? 'Tidak ada penugasan yang kamu tolak.'
                          : 'Belum ada tugas yang selesai.'}
                  </p>
                </div>
              ) : (
                reports.map((report) => (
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

                        <span
                          className={`admin-status ${getStatusClass(report.status)}`}
                        >
                          {getStatusLabel(report.status)}
                        </span>

                        {report.assignment_status && (
                          <span
                            className={`petugas-assignment-badge ${
                              report.assignment_status.toLowerCase()
                            }`}
                          >
                            {report.assignment_status === 'MENUNGGU'
                              ? 'Menunggu Konfirmasi'
                              : report.assignment_status === 'DITERIMA'
                                ? 'Diterima'
                                : 'Ditolak'}
                          </span>
                        )}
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

                      {/* PENUGASAN MENUNGGU RESPONS */}
                      {activeTab === 'pending' && (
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
                                  setRejectionTargets((previous) => ({
                                    ...previous,
                                    [report.id]: true,
                                  }))

                                  setErrorMessage('')
                                }}
                              >
                                <X size={16} />
                                Tolak Penugasan
                              </button>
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
                                onChange={(event) =>
                                  setRejectionReasons((previous) => ({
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
                                    setRejectionTargets((previous) => ({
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
                      )}

                      {/* PENUGASAN SUDAH DITERIMA */}
                      {activeTab === 'active' && (
                        <div className="petugas-accepted-panel">
                          <div>
                            <UserCheck size={17} />
                            <span>
                              {report.status === 'DITANGANI'
                                ? 'Kamu sedang menangani laporan ini.'
                                : 'Penugasan sudah kamu terima.'}
                            </span>
                          </div>

                          <Link
                            to={`/petugas/laporan/${report.id}`}
                            className="petugas-detail-link"
                          >
                            {report.status === 'DITANGANI'
                              ? 'Lihat Detail & Selesaikan'
                              : 'Lihat Detail & Mulai Pengerjaan'}
                            <ArrowUpRight size={15} />
                          </Link>
                        </div>
                      )}

                      {/* PENUGASAN DITOLAK */}
                      {activeTab === 'rejected' && (
                        <div className="petugas-rejected-note">
                          <strong>Alasan penolakanmu:</strong>
                          <p>
                            {report.assignment_response_note ||
                              'Tidak ada catatan penolakan.'}
                          </p>
                          <small>
                            Menunggu admin melakukan penugasan ulang.
                          </small>
                        </div>
                      )}

                      {/* TUGAS SELESAI */}
                      {activeTab === 'completed' && (
                        <div className="petugas-completed-panel">
                          <span className="petugas-completed-label">
                            <CheckCircle2 size={15} />
                            Tugas selesai
                          </span>

                          <Link
                            to={`/petugas/laporan/${report.id}`}
                            className="petugas-detail-link"
                          >
                            Lihat Detail
                            <ArrowUpRight size={15} />
                          </Link>
                        </div>
                      )}

                      {activeTab !== 'pending' &&
                        activeTab !== 'active' &&
                        activeTab !== 'rejected' &&
                        activeTab !== 'completed' && (
                          <Link
                            to={`/petugas/laporan/${report.id}`}
                            className="petugas-detail-link"
                          >
                            Lihat Detail
                            <ArrowUpRight size={15} />
                          </Link>
                        )}
                    </div>
                  </article>
                ))
              )}
            </div>

            {!isLoading && pagination.totalPages > 0 && (
              <div className="petugas-pagination">
                <span className="petugas-pagination-info">
                  Halaman {currentPage} dari {totalPages || 1}
                  <span className="petugas-pagination-total">
                    {' '}· {pagination.total} laporan
                  </span>
                </span>

                <div className="petugas-pagination-controls">
                  <button
                    type="button"
                    className="petugas-pagination-button"
                    onClick={handlePreviousPage}
                    disabled={!hasPreviousPage || isLoading}
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft size={17} />
                    <span>Sebelumnya</span>
                  </button>

                  <button
                    type="button"
                    className="petugas-pagination-button"
                    onClick={handleNextPage}
                    disabled={!hasNextPage || isLoading}
                    aria-label="Halaman berikutnya"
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

          <footer className="admin-footer">
            <Leaf size={16} />
            <span>CivicMind — Smart Community Platform</span>
          </footer>
        </div>
      </main>

      {dialog}
    </div>
  )
}

export default DashboardPetugas
