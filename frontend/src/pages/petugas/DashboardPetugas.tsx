import { useEffect, useMemo, useState } from 'react'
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
} from 'lucide-react'

import { clearSession, getCurrentUser, type AuthUser } from '../../services/auth'
import {
  getReportsPaginated,
  getReportStats,
  updateReportStatus,
  type ReportData,
  type ReportPagination,
  type ReportStatistics,
} from '../../services/report'

import './DashboardPetugas.css'

const ITEMS_PER_PAGE = 5

// Mengubah status backend menjadi label yang mudah dipahami petugas.
function getStatusLabel(status: string) {
  switch (status) {
    case 'BARU':
      return 'Menunggu Verifikasi'
    case 'TERVERIFIKASI':
      return 'Terverifikasi'
    case 'DITUGASKAN':
      return 'Menunggu Petugas'
    case 'DITANGANI':
      return 'Sedang Ditangani'
    case 'SELESAI':
      return 'Selesai'
    case 'DITOLAK':
      return 'Ditolak'
    default:
      return status
  }
}

// Mengubah status menjadi class CSS.
function getStatusClass(status: string) {
  switch (status) {
    case 'BARU':
    case 'DITOLAK':
      return 'admin-status-new'
    case 'TERVERIFIKASI':
    case 'DITUGASKAN':
    case 'DITANGANI':
      return 'admin-status-progress'
    case 'SELESAI':
      return 'admin-status-done'
    default:
      return 'admin-status-new'
  }
}

// Mengubah tanggal menjadi format Indonesia.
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

// Mengambil nilai waktu yang aman untuk pengurutan.
function getTimestamp(date: string) {
  const timestamp = new Date(date).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}

// Komponen kartu statistik.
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
      <div className={`admin-stat-icon ${color}`}>{icon}</div>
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

  const [user, setUser] = useState<AuthUser | null>(null)
  const [reports, setReports] = useState<ReportData[]>([])
  const [statistics, setStatistics] = useState<ReportStatistics | null>(null)
  const [pagination, setPagination] = useState<ReportPagination>({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 0,
  })

  const [currentPage, setCurrentPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Mengambil data pengguna yang sedang login.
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
        console.error('Gagal mengambil data petugas:', error)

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

  // Mengambil laporan sesuai halaman dan statistik keseluruhan.
  const fetchDashboardData = async (page = currentPage) => {
    setIsLoading(true)
    setErrorMessage('')

    try {
      const [reportResult, statsResult] = await Promise.all([
        getReportsPaginated(page, ITEMS_PER_PAGE),
        getReportStats(),
      ])

      setReports(
        Array.isArray(reportResult.reports)
          ? reportResult.reports
          : [],
      )

      setPagination(
        reportResult.pagination ?? {
          page,
          limit: ITEMS_PER_PAGE,
          total: reportResult.reports.length,
          totalPages: reportResult.reports.length > 0 ? 1 : 0,
        },
      )

      setStatistics(statsResult)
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

  // Muat ulang data setiap kali halaman berubah.
  useEffect(() => {
    void fetchDashboardData(currentPage)
  }, [currentPage])

  // Menjaga halaman tetap valid jika jumlah laporan berubah.
  useEffect(() => {
    const lastPage = pagination.totalPages

    if (currentPage > lastPage && currentPage > 1) {
      setCurrentPage(lastPage > 0 ? lastPage : 1)
    }
  }, [currentPage, pagination.totalPages])

  // Mengurutkan laporan pada halaman yang sedang ditampilkan.
  const sortedReports = useMemo(() => {
    return [...reports].sort(
      (a, b) => getTimestamp(b.created_at) - getTimestamp(a.created_at),
    )
  }, [reports])

  // Statistik berasal dari keseluruhan data backend, bukan halaman aktif.
  const totalReports = statistics?.summary.total ?? 0
  const waitingReports = statistics?.summary.ditugaskan ?? 0
  const processingReports = statistics?.summary.ditangani ?? 0
  const completedReports = statistics?.summary.selesai ?? 0

  const totalPages = pagination.totalPages
  const hasPreviousPage = currentPage > 1
  const hasNextPage = currentPage < totalPages

  // Memperbarui status laporan yang ditugaskan.
  const handleUpdateStatus = async (
    reportId: string,
    status: 'DITANGANI' | 'SELESAI',
  ) => {
    try {
      setUpdatingId(reportId)
      setErrorMessage('')
      setSuccessMessage('')

      await updateReportStatus(reportId, status)

      setSuccessMessage(
        status === 'DITANGANI'
          ? 'Laporan berhasil mulai ditangani.'
          : 'Laporan berhasil diselesaikan.',
      )

      await fetchDashboardData(currentPage)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui status laporan.',
      )
    } finally {
      setUpdatingId(null)
    }
  }

  // Berpindah halaman.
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

  // Mengakhiri sesi petugas.
  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  return (
    <div className="admin-layout petugas-layout">
      <aside className="admin-sidebar">
        <Link to="/petugas/dashboard" className="admin-brand">
          <span className="admin-brand-icon">
            <Leaf size={22} />
          </span>
          <span>CivicMind</span>
        </Link>

        <div className="admin-sidebar-label">MENU PETUGAS</div>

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
              Tindak lanjuti laporan warga dan bantu selesaikan
              permasalahan di lingkungan.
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
              <span className="admin-eyebrow">PANEL PETUGAS</span>
              <h1>Halo, {user?.name || 'Petugas'}! 👋</h1>
              <p>
                Pantau tugasmu dan tindak lanjuti laporan
                yang telah diberikan oleh admin.
              </p>
            </div>

            <button
              type="button"
              className="petugas-refresh-button"
              onClick={() => void fetchDashboardData(currentPage)}
              disabled={isLoading}
            >
              <RefreshCw size={16} />
              Muat Ulang
            </button>
          </section>

          {errorMessage && (
            <div className="petugas-message petugas-error" role="alert">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="petugas-message petugas-success" role="status">
              {successMessage}
            </div>
          )}

          <section className="admin-stats">
            <StatCard
              title="Total Tugas"
              value={isLoading ? '—' : totalReports}
              description="Semua laporan ditugaskan"
              icon={<FileText size={21} />}
              color="admin-stat-green"
            />

            <StatCard
              title="Menunggu"
              value={isLoading ? '—' : waitingReports}
              description="Belum mulai ditangani"
              icon={<Clock3 size={21} />}
              color="admin-stat-orange"
            />

            <StatCard
              title="Diproses"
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
                <h2>Daftar Laporan Tugas</h2>
                <p>
                  Laporan yang ditugaskan kepada akun petugas ini.
                </p>
              </div>

              <span className="admin-view-all">
                {isLoading ? 'Memuat...' : `${pagination.total} tugas`}
              </span>
            </div>

            <div className="admin-report-list">
              {isLoading ? (
                <p>Memuat daftar tugas...</p>
              ) : sortedReports.length === 0 ? (
                <p>Belum ada laporan yang ditugaskan kepadamu.</p>
              ) : (
                sortedReports.map((report) => (
                  <article className="admin-report-card" key={report.id}>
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
                      </div>

                      <h3>{report.title}</h3>

                      <div className="admin-report-details">
                        <span>{report.category_name || 'Kategori'}</span>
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

                      <div className="petugas-actions">
                        {report.status === 'DITUGASKAN' && (
                          <button
                            type="button"
                            className="petugas-action-button petugas-start"
                            disabled={updatingId === report.id}
                            onClick={() =>
                              handleUpdateStatus(report.id, 'DITANGANI')
                            }
                          >
                            {updatingId === report.id
                              ? 'Memproses...'
                              : 'Mulai Penanganan'}
                          </button>
                        )}

                        {report.status === 'DITANGANI' && (
                          <button
                            type="button"
                            className="petugas-action-button petugas-finish"
                            disabled={updatingId === report.id}
                            onClick={() =>
                              handleUpdateStatus(report.id, 'SELESAI')
                            }
                          >
                            {updatingId === report.id
                              ? 'Memproses...'
                              : 'Tandai Selesai'}
                          </button>
                        )}

                        {report.status === 'SELESAI' && (
                          <span className="petugas-completed-label">
                            <CheckCircle2 size={15} />
                            Tugas selesai
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="admin-report-arrow">
                      <ArrowUpRight size={19} />
                    </div>
                  </article>
                ))
              )}
            </div>

            {!isLoading && totalPages > 0 && (
              <div className="petugas-pagination">
                <span className="petugas-pagination-info">
                  Halaman {currentPage} dari {totalPages}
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
                Data yang ditampilkan hanya laporan yang ditugaskan
                kepada akun petugas yang sedang login.
              </p>
            </div>
          </section>

          <footer className="admin-footer">
            <Leaf size={16} />
            <span>CivicMind — Smart Community Platform</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default DashboardPetugas