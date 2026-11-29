
import { Link, useNavigate } from 'react-router-dom'
import { clearSession, getCurrentUser, type AuthUser } from '../services/auth'
import {
  getReportsPaginated,
  getReportStats,
  getCategories,
  type ReportData,
  type ReportStatistics,
  type ReportPagination,
  type Category,
} from '../services/report'
import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard,
  PlusCircle,
  History,
  UserRound,
  LogOut,
  Bell,
  Search,
  MapPin,
  CalendarDays,
  FileText,
  Clock3,
  Wrench,
  CheckCircle2,
  ArrowUpRight,
  Leaf,
  ShieldCheck,
  UserCheck,
  XCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import './DashboardWarga.css'

const PAGE_SIZE = 5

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

function getStatusClass(status: string) {
  switch (status) {
    case 'BARU':
      return 'status-waiting'
    case 'TERVERIFIKASI':
      return 'status-verified'
    case 'DITUGASKAN':
      return 'status-assigned'
    case 'DITANGANI':
      return 'status-progress'
    case 'SELESAI':
      return 'status-done'
    case 'DITOLAK':
      return 'status-rejected'
    default:
      return ''
  }
}

function formatDate(date: string) {
  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return '-'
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
    <article className="dashboard-stat-card">
      <div className={`dashboard-stat-icon ${color}`}>{icon}</div>
      <div className="dashboard-stat-info">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
    </article>
  )
}

function DashboardWarga() {
  const navigate = useNavigate()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [reports, setReports] = useState<ReportData[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [statistics, setStatistics] = useState<ReportStatistics | null>(null)
  const [pagination, setPagination] = useState<ReportPagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState('')

  const [isUserLoading, setIsUserLoading] = useState(true)
  const [isReportsLoading, setIsReportsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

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

        if (currentUser.role !== 'warga') {
          navigate('/login', { replace: true })
          return
        }

        setUser(currentUser)
      } catch (error) {
        console.error('Gagal mengambil data pengguna:', error)

        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil data pengguna.',
          )
        }
      } finally {
        if (isMounted) setIsUserLoading(false)
      }
    }

    const fetchCategoryList = async () => {
      try {
        const categoryData = await getCategories()

        if (isMounted) {
          setCategories(Array.isArray(categoryData) ? categoryData : [])
        }
      } catch (error) {
        console.error('Gagal mengambil data kategori:', error)
      }
    }

    void fetchUser()
    void fetchCategoryList()

    return () => {
      isMounted = false
    }
  }, [navigate])

  useEffect(() => {
    let isMounted = true

    const fetchDashboardData = async () => {
      setIsReportsLoading(true)

      try {
        const [reportResult, statsResult] = await Promise.all([
          getReportsPaginated(currentPage, PAGE_SIZE),
          getReportStats(),
        ])

        if (!isMounted) return

        setReports(reportResult.reports)
        setPagination(reportResult.pagination)
        setStatistics(statsResult)
        setErrorMessage('')
      } catch (error) {
        console.error('Gagal mengambil data dashboard:', error)

        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil data laporan.',
          )
        }
      } finally {
        if (isMounted) setIsReportsLoading(false)
      }
    }

    void fetchDashboardData()

    return () => {
      isMounted = false
    }
  }, [currentPage])

  const summary = statistics?.summary

  const totalReports = summary?.total ?? 0
  const waitingReports = summary?.baru ?? 0
  const processingReports =
    (summary?.terverifikasi ?? 0) +
    (summary?.ditugaskan ?? 0) +
    (summary?.ditangani ?? 0)
  const completedReports = summary?.selesai ?? 0

  const categoryMap = useMemo(() => {
    return new Map(
      categories.map((category) => [String(category.id), category.name]),
    )
  }, [categories])

  const filteredReports = useMemo(() => {
    const keyword = searchQuery.toLowerCase().trim()

    if (!keyword) return reports

    return reports.filter((report) => {
      const categoryName =
        report.category_name ||
        categoryMap.get(String(report.category_id)) ||
        'Kategori'

      return (
        report.title.toLowerCase().includes(keyword) ||
        report.location.toLowerCase().includes(keyword) ||
        categoryName.toLowerCase().includes(keyword) ||
        String(report.id).toLowerCase().includes(keyword) ||
        getStatusLabel(report.status).toLowerCase().includes(keyword)
      )
    })
  }, [reports, categoryMap, searchQuery])

  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  const handlePageChange = (page: number) => {
    if (
      page < 1 ||
      page > pagination.totalPages ||
      page === currentPage
    ) {
      return
    }

    setCurrentPage(page)
  }

  const startItem =
    pagination.total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const endItem = Math.min(currentPage * PAGE_SIZE, pagination.total)

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <Link to="/warga/dashboard" className="dashboard-brand">
          <span className="dashboard-brand-icon">
            <Leaf size={22} />
          </span>
          <span>CivicMind</span>
        </Link>

        <div className="dashboard-sidebar-label">MENU UTAMA</div>

        <nav className="dashboard-navigation">
          <Link to="/warga/dashboard" className="dashboard-nav-item active">
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <Link to="/warga/laporan/buat" className="dashboard-nav-item">
            <PlusCircle size={19} />
            <span>Buat Laporan</span>
          </Link>

          <Link to="/warga/riwayat" className="dashboard-nav-item">
            <History size={19} />
            <span>Riwayat Laporan</span>
          </Link>

          <Link to="/warga/profil" className="dashboard-nav-item">
            <UserRound size={19} />
            <span>Profil Saya</span>
          </Link>
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-help-card">
            <div className="dashboard-help-icon">
              <Leaf size={20} />
            </div>
            <strong>Peduli lingkungan?</strong>
            <p>
              Laporkan masalah di sekitarmu dan bantu lingkungan menjadi
              lebih baik.
            </p>
            <Link to="/warga/laporan/buat">
              Buat laporan <ArrowUpRight size={15} />
            </Link>
          </div>

          <button
            type="button"
            className="dashboard-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="dashboard-mobile-brand">
            <Leaf size={21} />
            <strong>CivicMind</strong>
          </div>

          <div className="dashboard-search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Cari laporan di halaman ini..."
              aria-label="Cari laporan di halaman ini"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="dashboard-topbar-right">
            <button
              type="button"
              className="dashboard-notification"
              aria-label="Notifikasi"
            >
              <Bell size={19} />
              <span />
            </button>

            <div className="dashboard-user">
              <div className="dashboard-avatar">
                {user?.name?.charAt(0).toUpperCase() || '?'}
              </div>
              <div>
                <strong>
                  {isUserLoading
                    ? 'Memuat pengguna...'
                    : user?.name || 'Pengguna'}
                </strong>
                <small>{user?.role || 'Warga'}</small>
              </div>
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome">
            <div>
              <span className="dashboard-eyebrow">DASHBOARD WARGA</span>
              <h1>
                Halo, {isUserLoading ? '...' : user?.name || 'Warga'}! 👋
              </h1>
              <p>
                Pantau laporanmu dan ikut berkontribusi untuk lingkungan
                yang lebih baik.
              </p>
            </div>

            <Link
              to="/warga/laporan/buat"
              className="dashboard-create-button"
            >
              <PlusCircle size={18} />
              Buat Laporan
            </Link>
          </section>

          {errorMessage && (
            <div role="alert" className="dashboard-error-message">
              {errorMessage}
            </div>
          )}

          <section className="dashboard-stats">
            <StatCard
              title="Total Laporan"
              value={isReportsLoading ? '—' : totalReports}
              description="Semua laporan kamu"
              icon={<FileText size={21} />}
              color="stat-green"
            />
            <StatCard
              title="Menunggu"
              value={isReportsLoading ? '—' : waitingReports}
              description="Menunggu verifikasi"
              icon={<Clock3 size={21} />}
              color="stat-orange"
            />
            <StatCard
              title="Dalam Proses"
              value={isReportsLoading ? '—' : processingReports}
              description="Verifikasi hingga penanganan"
              icon={<Wrench size={21} />}
              color="stat-blue"
            />
            <StatCard
              title="Selesai"
              value={isReportsLoading ? '—' : completedReports}
              description="Berhasil diselesaikan"
              icon={<CheckCircle2 size={21} />}
              color="stat-purple"
            />
          </section>

          <section className="dashboard-report-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>Laporan Terbaru</h2>
                <p>
                  {isReportsLoading
                    ? 'Sedang mengambil data laporan...'
                    : `Menampilkan ${startItem}–${endItem} dari ${pagination.total} laporan.`}
                </p>
              </div>

              <Link to="/warga/riwayat" className="dashboard-view-all">
                Lihat semua <ArrowUpRight size={16} />
              </Link>
            </div>

            <div className="dashboard-report-list">
              {isReportsLoading ? (
                <p>Memuat laporan...</p>
              ) : filteredReports.length === 0 ? (
                <p>
                  {searchQuery
                    ? 'Tidak ada laporan yang cocok pada halaman ini.'
                    : 'Kamu belum memiliki laporan.'}
                </p>
              ) : (
                filteredReports.map((report) => (
                  <article
                    className="dashboard-report-card"
                    key={report.id}
                  >
                    <div className="dashboard-report-symbol">
                      <FileText size={21} />
                    </div>

                    <div className="dashboard-report-info">
                      <div className="dashboard-report-meta">
                        <span>#{report.id}</span>
                        <span
                          className={`dashboard-status ${getStatusClass(report.status)}`}
                        >
                          {getStatusLabel(report.status)}
                        </span>
                      </div>

                      <h3>{report.title}</h3>

                      <div className="dashboard-report-details">
                        <span>
                          {report.category_name ||
                            categoryMap.get(String(report.category_id)) ||
                            'Kategori'}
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

                      {report.status === 'DITOLAK' &&
                        report.rejection_reason && (
                          <div className="dashboard-rejection-reason">
                            <XCircle size={15} />
                            <div>
                              <strong>Alasan penolakan</strong>
                              <p>{report.rejection_reason}</p>
                            </div>
                          </div>
                        )}

                      {report.status === 'TERVERIFIKASI' && (
                        <div className="dashboard-report-note">
                          <ShieldCheck size={15} />
                          Laporan telah diverifikasi admin.
                        </div>
                      )}

                      {report.status === 'DITUGASKAN' && (
                        <div className="dashboard-report-note">
                          <UserCheck size={15} />
                          Laporan telah ditugaskan kepada petugas.
                        </div>
                      )}
                    </div>

                    <Link
                      to={`/warga/riwayat/${report.id}`}
                      className="dashboard-report-action"
                      aria-label={`Lihat detail ${report.title}`}
                      title="Lihat detail laporan"
                    >
                      <ArrowUpRight size={19} />
                    </Link>
                  </article>
                ))
              )}
            </div>

            {pagination.totalPages > 1 && (
              <div className="dashboard-pagination">
                <span>
                  Halaman {pagination.page} dari {pagination.totalPages}
                </span>

                <div className="dashboard-pagination-actions">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage <= 1 || isReportsLoading}
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft size={18} />
                    Sebelumnya
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={
                      currentPage >= pagination.totalPages ||
                      isReportsLoading
                    }
                    aria-label="Halaman berikutnya"
                  >
                    Berikutnya
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="dashboard-bottom-banner">
            <div className="dashboard-banner-icon">
              <Leaf size={28} />
            </div>
            <div>
              <h2>Perubahan dimulai dari kepedulianmu.</h2>
              <p>
                Menemukan masalah di lingkungan sekitar? Jangan ragu untuk
                melaporkannya.
              </p>
            </div>
            <Link to="/warga/laporan/buat">
              Laporkan Sekarang <ArrowUpRight size={16} />
            </Link>
          </section>
        </div>
      </main>
    </div>
  )
}

export default DashboardWarga
