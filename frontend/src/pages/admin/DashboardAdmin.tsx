
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  ClipboardList,
  Users,
  Settings,
  LogOut,
  Bell,
  Leaf,
  ArrowUpRight,
  Clock3,
  CheckCircle2,
  AlertCircle,
  MapPin,
  CalendarDays,
  TrendingUp,
  Menu,
  Check,
  X,
  UserRound,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { clearSession, getCurrentUser, type AuthUser } from '../../services/auth'
import {
  getReportsPaginated,
  getReportStats,
  getCategories,
  getPetugas,
  updateReportStatus,
  assignReport,
  type ReportData,
  type Category,
  type Petugas,
  type ReportStatistics,
  type ReportPagination,
} from '../../services/report'
import './DashboardAdmin.css'

const PAGE_SIZE = 5

const initialPagination: ReportPagination = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 0,
}

const categoryColors = [
  '#07834f',
  '#0e7490',
  '#d97706',
  '#7c3aed',
  '#db5275',
]

function getStatusLabel(status: string) {
  switch (status) {
    case 'BARU': return 'BARU'
    case 'DITOLAK': return 'DITOLAK'
    case 'TERVERIFIKASI': return 'TERVERIFIKASI'
    case 'DITUGASKAN': return 'DITUGASKAN'
    case 'DITANGANI': return 'DITANGANI'
    case 'SELESAI': return 'SELESAI'
    default: return status
  }
}

function getStatusClass(status: string) {
  switch (status) {
    case 'BARU':
    case 'DITOLAK':
      return 'admin-status-new'
    case 'TERVERIFIKASI':
      return 'admin-status-verified'
    case 'DITUGASKAN':
      return 'admin-status-assigned'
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

function getLastSixMonths() {
  const now = new Date()

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - (5 - index),
      1
    )

    return {
      month: date.toLocaleDateString('id-ID', { month: 'short' }),
      year: date.getFullYear(),
      monthIndex: date.getMonth(),
    }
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
      <div className={`admin-stat-icon ${color}`}>{icon}</div>
      <div className="admin-stat-info">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
    </article>
  )
}

function DashboardAdmin() {
  const navigate = useNavigate()

  const [user, setUser] = useState<AuthUser | null>(null)

  // Data antrean tindakan dan laporan terbaru dipisah.
  const [actionReports, setActionReports] = useState<ReportData[]>([])
  const [recentReports, setRecentReports] = useState<ReportData[]>([])

  // Pagination masing-masing daftar memiliki state sendiri.
  const [actionPage, setActionPage] = useState(1)
  const [recentPage, setRecentPage] = useState(1)

  const [actionPagination, setActionPagination] =
    useState<ReportPagination>(initialPagination)

  const [recentPagination, setRecentPagination] =
    useState<ReportPagination>(initialPagination)

  const [statistics, setStatistics] = useState<ReportStatistics | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [petugas, setPetugas] = useState<Petugas[]>([])

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isActionLoading, setIsActionLoading] = useState(true)
  const [isRecentLoading, setIsRecentLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [savingReportId, setSavingReportId] = useState<string | null>(null)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [rejectionTarget, setRejectionTarget] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')

  const [selectedPetugas, setSelectedPetugas] = useState<
    Record<string, string>
  >({})

  // Memuat data umum dashboard.
  const fetchBaseData = async () => {
    const results = await Promise.allSettled([
      getCurrentUser(),
      getReportStats(),
      getCategories(),
      getPetugas(),
    ])

    const errors: string[] = []

    const userResult = results[0]

    if (userResult.status === 'fulfilled') {
      const currentUser = userResult.value

      if (!currentUser || currentUser.role !== 'admin') {
        clearSession()
        navigate('/login', { replace: true })
        return
      }

      setUser(currentUser)
    } else {
      errors.push('Data pengguna gagal dimuat.')
      console.error(userResult.reason)
    }

    const statsResult = results[1]

    if (statsResult.status === 'fulfilled') {
      setStatistics(statsResult.value)
    } else {
      errors.push('Statistik gagal dimuat.')
      console.error(statsResult.reason)
    }

    const categoriesResult = results[2]

    if (categoriesResult.status === 'fulfilled') {
      setCategories(
        Array.isArray(categoriesResult.value)
          ? categoriesResult.value
          : []
      )
    } else {
      errors.push('Kategori gagal dimuat.')
      console.error(categoriesResult.reason)
    }

    const petugasResult = results[3]

    if (petugasResult.status === 'fulfilled') {
      setPetugas(
        Array.isArray(petugasResult.value)
          ? petugasResult.value
          : []
      )
    } else {
      errors.push('Daftar petugas gagal dimuat.')
      console.error(petugasResult.reason)
    }

    if (errors.length) {
      setErrorMessage(errors.join(' '))
    }
  }

  // Mengambil halaman antrean secara independen.
  const fetchActionReports = async () => {
    setIsActionLoading(true)

    try {
      const result = await getReportsPaginated(actionPage, PAGE_SIZE)

      setActionReports(
        Array.isArray(result.reports) ? result.reports : []
      )

      setActionPagination(result.pagination)
    } catch (error) {
      console.error('Gagal mengambil antrean admin:', error)
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal memuat antrean tindakan admin.'
      )
    } finally {
      setIsActionLoading(false)
    }
  }

  // Mengambil halaman laporan terbaru secara independen.
  const fetchRecentReports = async () => {
    setIsRecentLoading(true)

    try {
      const result = await getReportsPaginated(recentPage, PAGE_SIZE)

      setRecentReports(
        Array.isArray(result.reports) ? result.reports : []
      )

      setRecentPagination(result.pagination)
    } catch (error) {
      console.error('Gagal mengambil laporan terbaru:', error)
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal memuat laporan terbaru.'
      )
    } finally {
      setIsRecentLoading(false)
    }
  }

  useEffect(() => {
    void fetchBaseData()
  }, [])

  // Perubahan halaman antrean hanya memuat antrean.
  useEffect(() => {
    void fetchActionReports()
  }, [actionPage])

  // Perubahan halaman terbaru hanya memuat daftar terbaru.
  useEffect(() => {
    void fetchRecentReports()
  }, [recentPage])

  const summary = statistics?.summary

  const totalReports = summary?.total ?? 0
  const waitingReports = summary?.baru ?? 0

  const processingReports =
    (summary?.ditugaskan ?? 0) +
    (summary?.ditangani ?? 0)

  const completedReports = summary?.selesai ?? 0

  const categoryStats = useMemo(() => {
    return (statistics?.byCategory ?? []).map((item, index) => {
      const count = item.total

      return {
        name: item.name || 'Tanpa kategori',
        count,
        percentage:
          totalReports > 0
            ? Math.round((count / totalReports) * 100)
            : 0,
        color: categoryColors[index % categoryColors.length],
      }
    })
  }, [statistics, totalReports])

  const monthlyReports = useMemo(() => {
    const months = getLastSixMonths()
    const monthlyData = statistics?.byMonth ?? []

    return months.map((month) => {
      const matched = monthlyData.find(
        (item) =>
          item.year === month.year &&
          item.month === month.monthIndex + 1
      )

      return {
        month: month.month,
        value: matched?.total ?? 0,
      }
    })
  }, [statistics])

  const actionableReports = useMemo(() => {
    return [...actionReports]
      .filter(
        (report) =>
          report.status === 'BARU' ||
          report.status === 'TERVERIFIKASI'
      )
      .sort((a, b) => {
        const dateA = new Date(a.created_at).getTime()
        const dateB = new Date(b.created_at).getTime()

        return (
          (Number.isNaN(dateA) ? 0 : dateA) -
          (Number.isNaN(dateB) ? 0 : dateB)
        )
      })
  }, [actionReports])

  const donutBackground = useMemo(() => {
    if (totalReports === 0) {
      return 'conic-gradient(#e5eee9 0% 100%)'
    }

    let currentPercentage = 0

    const segments = categoryStats.map((category) => {
      const start = currentPercentage
      currentPercentage += (category.count / totalReports) * 100

      return `${category.color} ${start}% ${currentPercentage}%`
    })

    return `conic-gradient(${segments.join(', ')})`
  }, [categoryStats, totalReports])

  const getCategoryName = (report: ReportData) => {
    if (report.category_name) {
      return report.category_name
    }

    const category = categories.find(
      (item) => String(item.id) === String(report.category_id)
    )

    return category?.name || 'Kategori'
  }

  const getPetugasName = (assignedTo: string | null) => {
    if (!assignedTo) {
      return 'Belum ditugaskan'
    }

    const officer = petugas.find(
      (item) => String(item.id) === String(assignedTo)
    )

    return officer?.name || `Petugas #${assignedTo}`
  }

  // Pindah halaman antrean tanpa mengubah halaman laporan terbaru.
  const handleActionPageChange = (page: number) => {
    if (
      page < 1 ||
      page > actionPagination.totalPages ||
      page === actionPage
    ) {
      return
    }

    setActionPage(page)
    setRejectionTarget(null)
    setRejectionReason('')
  }

  // Pindah halaman laporan terbaru tanpa mengubah antrean.
  const handleRecentPageChange = (page: number) => {
    if (
      page < 1 ||
      page > recentPagination.totalPages ||
      page === recentPage
    ) {
      return
    }

    setRecentPage(page)
  }

  // Memuat ulang kedua daftar setelah aksi admin.
  const refreshReportLists = async () => {
    await Promise.all([
      fetchActionReports(),
      fetchRecentReports(),
      fetchBaseData(),
    ])
  }

  const handleVerify = async (reportId: string) => {
    try {
      setIsSaving(true)
      setSavingReportId(reportId)
      setErrorMessage('')
      setSuccessMessage('')

      await updateReportStatus(reportId, 'TERVERIFIKASI')

      setSuccessMessage(`Laporan #${reportId} berhasil diverifikasi.`)
      setRejectionTarget(null)
      setRejectionReason('')

      await refreshReportLists()
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal memverifikasi laporan.'
      )
    } finally {
      setIsSaving(false)
      setSavingReportId(null)
    }
  }

  const handleReject = async (reportId: string) => {
    const reason = rejectionReason.trim()

    if (reason.length < 5) {
      setErrorMessage('Alasan penolakan minimal 5 karakter.')
      return
    }

    try {
      setIsSaving(true)
      setSavingReportId(reportId)
      setErrorMessage('')
      setSuccessMessage('')

      await updateReportStatus(reportId, 'DITOLAK', reason)

      setSuccessMessage(`Laporan #${reportId} berhasil ditolak.`)
      setRejectionTarget(null)
      setRejectionReason('')

      await refreshReportLists()
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menolak laporan.'
      )
    } finally {
      setIsSaving(false)
      setSavingReportId(null)
    }
  }

  const handleAssign = async (reportId: string) => {
    const officerId = selectedPetugas[reportId]

    if (!officerId) {
      setErrorMessage('Pilih petugas terlebih dahulu.')
      return
    }

    try {
      setIsSaving(true)
      setSavingReportId(reportId)
      setErrorMessage('')
      setSuccessMessage('')

      await assignReport(reportId, Number(officerId))

      setSuccessMessage(`Laporan #${reportId} berhasil ditugaskan.`)

      setSelectedPetugas((previous) => ({
        ...previous,
        [reportId]: '',
      }))

      await refreshReportLists()
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menugaskan petugas.'
      )
    } finally {
      setIsSaving(false)
      setSavingReportId(null)
    }
  }

  const toggleRejectionForm = (reportId: string) => {
    setErrorMessage('')
    setRejectionReason('')
    setRejectionTarget((current) =>
      current === reportId ? null : reportId
    )
  }

  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  const currentMonth = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to="/admin/dashboard" className="admin-brand">
          <span className="admin-brand-icon">
            <Leaf size={22} />
          </span>
          <span>CivicMind</span>
        </Link>

        <div className="admin-sidebar-label">MENU ADMIN</div>

        <nav className="admin-navigation">
          <Link to="/admin/dashboard" className="admin-nav-item active">
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <a href="#antrean-admin" className="admin-nav-item">
            <FileText size={19} />
            <span>Verifikasi Laporan</span>
          </a>

          <a href="#laporan-terbaru" className="admin-nav-item">
            <ClipboardList size={19} />
            <span>Laporan Terbaru</span>
          </a>

          <a href="#ringkasan-kategori" className="admin-nav-item">
            <Users size={19} />
            <span>Ringkasan Kategori</span>
          </a>

          <a href="#pengaturan" className="admin-nav-item">
            <Settings size={19} />
            <span>Pengaturan</span>
          </a>
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-help-card">
            <div className="admin-help-icon">
              <Leaf size={20} />
            </div>
            <strong>Kelola lingkungan bersama</strong>
            <p>
              Pantau laporan warga dan pastikan setiap permasalahan
              mendapatkan tindak lanjut yang tepat.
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
            Panel Administrasi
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
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div>
                <strong>{user?.name || 'Administrator'}</strong>
                <small>Admin Desa</small>
              </div>
            </div>
          </div>
        </header>

        {mobileMenuOpen && (
          <nav className="admin-mobile-navigation">
            <Link to="/admin/dashboard">Dashboard</Link>
            <a href="#antrean-admin">Verifikasi Laporan</a>
            <a href="#laporan-terbaru">Laporan Terbaru</a>
            <a href="#ringkasan-kategori">Ringkasan Kategori</a>
            <button type="button" onClick={handleLogout}>
              Keluar
            </button>
          </nav>
        )}

        <div className="admin-content">
          <section className="admin-welcome">
            <div>
              <span className="admin-eyebrow">ADMINISTRASI DESA</span>
              <h1>Dashboard Admin 👋</h1>
              <p>
                Pantau laporan warga dan perkembangan penanganan
                masalah di lingkungan desa.
              </p>
            </div>

            <div className="admin-date-badge">
              <CalendarDays size={17} />
              <span>{currentMonth}</span>
            </div>
          </section>

          {errorMessage && (
            <div className="admin-feedback admin-feedback-error" role="alert">
              <AlertCircle size={17} />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="admin-feedback admin-feedback-success" role="status">
              <CheckCircle2 size={17} />
              <span>{successMessage}</span>
            </div>
          )}

          <section className="admin-stats">
            <StatCard
              title="Total Laporan"
              value={totalReports}
              description="Seluruh laporan masuk"
              icon={<FileText size={21} />}
              color="admin-stat-green"
            />
            <StatCard
              title="Menunggu Verifikasi"
              value={waitingReports}
              description="Perlu pemeriksaan admin"
              icon={<Clock3 size={21} />}
              color="admin-stat-orange"
            />
            <StatCard
              title="Sedang Ditangani"
              value={processingReports}
              description="Ditugaskan dan diproses"
              icon={<TrendingUp size={21} />}
              color="admin-stat-blue"
            />
            <StatCard
              title="Selesai"
              value={completedReports}
              description="Penanganan diselesaikan"
              icon={<CheckCircle2 size={21} />}
              color="admin-stat-purple"
            />
          </section>

          <section className="admin-chart-grid">
            <article className="admin-panel admin-monthly-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Grafik Laporan</h2>
                  <p>Jumlah laporan selama enam bulan terakhir</p>
                </div>
                <span className="admin-panel-tag">6 Bulan</span>
              </div>

              <div className="admin-bar-chart">
                <div className="admin-chart-y-axis">
                  <span>100</span>
                  <span>75</span>
                  <span>50</span>
                  <span>25</span>
                  <span>0</span>
                </div>

                <div className="admin-chart-bars">
                  {monthlyReports.map((item) => (
                    <div className="admin-chart-column" key={item.month}>
                      <div className="admin-chart-bar-area">
                        <div
                          className="admin-chart-bar"
                          style={{
                            height: `${Math.min(item.value, 100)}%`,
                          }}
                          title={`${item.value} laporan`}
                        />
                      </div>
                      <span>{item.month}</span>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            <article
              className="admin-panel admin-category-panel"
              id="ringkasan-kategori"
            >
              <div className="admin-panel-heading">
                <div>
                  <h2>Kategori Laporan</h2>
                  <p>Distribusi laporan berdasarkan kategori</p>
                </div>
              </div>

              <div className="admin-category-content">
                <div
                  className="admin-donut"
                  role="img"
                  aria-label="Diagram distribusi kategori laporan"
                  style={{ background: donutBackground }}
                >
                  <div className="admin-donut-center">
                    <strong>{totalReports}</strong>
                    <span>Laporan</span>
                  </div>
                </div>

                <div className="admin-category-legend">
                  {categoryStats.map((category) => (
                    <div
                      className="admin-category-item"
                      key={category.name}
                    >
                      <span
                        className="admin-category-dot"
                        style={{ background: category.color }}
                      />
                      <span className="admin-category-name">
                        {category.name}
                      </span>
                      <strong>{category.percentage}%</strong>
                    </div>
                  ))}

                  {categoryStats.length === 0 && (
                    <p>Belum ada data kategori.</p>
                  )}
                </div>
              </div>
            </article>
          </section>

          {/* PAGINATION PERTAMA: ANTREAN TINDAKAN ADMIN */}
          <section
            className="admin-panel admin-action-panel"
            id="antrean-admin"
          >
            <div className="admin-panel-heading">
              <div>
                <h2>Antrean Tindakan Admin</h2>
                <p>
                  Verifikasi laporan baru atau tugaskan laporan yang sudah
                  terverifikasi.
                </p>
              </div>

              <button
                type="button"
                className="admin-refresh-button"
                onClick={refreshReportLists}
                disabled={isActionLoading || isRecentLoading || isSaving}
              >
                <RefreshCw size={15} />
                <span>Perbarui</span>
              </button>
            </div>

            {isActionLoading ? (
              <p className="admin-empty-state">Memuat antrean laporan...</p>
            ) : actionableReports.length === 0 ? (
              <div className="admin-empty-state">
                <CheckCircle2 size={25} />
                <strong>Tidak ada antrean tindakan di halaman ini.</strong>
                <span>
                  Gunakan pagination antrean untuk memeriksa halaman lainnya.
                </span>
              </div>
            ) : (
              <div className="admin-action-list">
                {actionableReports.map((report) => {
                  const isReportSaving = savingReportId === report.id

                  return (
                    <article className="admin-action-card" key={report.id}>
                      <div className="admin-action-card-top">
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
                            <span>{getCategoryName(report)}</span>
                            <span>
                              <MapPin size={13} />
                              {report.location}
                            </span>
                            <span>
                              <CalendarDays size={13} />
                              {formatDate(report.created_at)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {report.status === 'BARU' && (
                        <div className="admin-action-controls">
                          {rejectionTarget === report.id ? (
                            <div className="admin-rejection-form">
                              <label htmlFor={`rejection-${report.id}`}>
                                Alasan penolakan
                              </label>

                              <textarea
                                id={`rejection-${report.id}`}
                                value={rejectionReason}
                                onChange={(event) =>
                                  setRejectionReason(event.target.value)
                                }
                                placeholder="Jelaskan alasan laporan ditolak..."
                                rows={3}
                                minLength={5}
                              />

                              <small>
                                Minimal 5 karakter. Alasan ini akan disimpan
                                pada data laporan.
                              </small>

                              <div className="admin-action-buttons">
                                <button
                                  type="button"
                                  className="admin-action-button admin-button-reject"
                                  onClick={() => handleReject(report.id)}
                                  disabled={isSaving}
                                >
                                  <X size={15} />
                                  {isReportSaving ? 'Memproses...' : 'Konfirmasi Tolak'}
                                </button>

                                <button
                                  type="button"
                                  className="admin-action-button admin-button-cancel"
                                  onClick={() => toggleRejectionForm(report.id)}
                                  disabled={isSaving}
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="admin-action-buttons">
                              <button
                                type="button"
                                className="admin-action-button admin-button-verify"
                                onClick={() => handleVerify(report.id)}
                                disabled={isSaving}
                              >
                                <Check size={15} />
                                {isReportSaving ? 'Memproses...' : 'Verifikasi'}
                              </button>

                              <button
                                type="button"
                                className="admin-action-button admin-button-reject"
                                onClick={() => toggleRejectionForm(report.id)}
                                disabled={isSaving}
                              >
                                <X size={15} />
                                Tolak
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {report.status === 'TERVERIFIKASI' && (
                        <div className="admin-assignment-form">
                          <div className="admin-assignment-label">
                            <UserRound size={16} />
                            <span>Pilih petugas penanganan</span>
                          </div>

                          <div className="admin-assignment-controls">
                            <select
                              value={selectedPetugas[report.id] || ''}
                              onChange={(event) =>
                                setSelectedPetugas((previous) => ({
                                  ...previous,
                                  [report.id]: event.target.value,
                                }))
                              }
                              disabled={isSaving}
                            >
                              <option value="">Pilih petugas...</option>
                              {petugas.map((officer) => (
                                <option key={officer.id} value={officer.id}>
                                  {officer.name}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              className="admin-action-button admin-button-assign"
                              onClick={() => handleAssign(report.id)}
                              disabled={
                                isSaving ||
                                !selectedPetugas[report.id] ||
                                petugas.length === 0
                              }
                            >
                              <Check size={15} />
                              {isReportSaving ? 'Memproses...' : 'Tugaskan'}
                            </button>
                          </div>

                          {petugas.length === 0 && (
                            <small className="admin-assignment-hint">
                              Belum ada petugas yang tersedia.
                            </small>
                          )}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}

            {actionPagination.totalPages > 1 && (
              <div className="admin-pagination">
                <span>
                  Halaman {actionPage} dari {actionPagination.totalPages}
                  {' · '}Total {actionPagination.total} laporan
                </span>

                <div className="admin-pagination-actions">
                  <button
                    type="button"
                    onClick={() => handleActionPageChange(actionPage - 1)}
                    disabled={
                      actionPage <= 1 ||
                      isActionLoading ||
                      isSaving
                    }
                  >
                    <ChevronLeft size={17} />
                    Sebelumnya
                  </button>

                  <button
                    type="button"
                    onClick={() => handleActionPageChange(actionPage + 1)}
                    disabled={
                      actionPage >= actionPagination.totalPages ||
                      isActionLoading ||
                      isSaving
                    }
                  >
                    Berikutnya
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* PAGINATION KEDUA: LAPORAN TERBARU */}
          <section
            className="admin-panel admin-recent-panel"
            id="laporan-terbaru"
          >
            <div className="admin-panel-heading">
              <div>
                <h2>Laporan Terbaru</h2>
                <p>Menampilkan laporan pada halaman aktif.</p>
              </div>

              <span className="admin-view-all">
                {isRecentLoading ? 'Memuat...' : `Total ${recentPagination.total} laporan`}
              </span>
            </div>

            <div className="admin-report-list">
              {isRecentLoading ? (
                <p>Memuat laporan...</p>
              ) : recentReports.length === 0 ? (
                <p>Belum ada laporan yang masuk.</p>
              ) : (
                recentReports.map((report) => (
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
                        <span>{getCategoryName(report)}</span>
                        <span>
                          <MapPin size={13} />
                          {report.location}
                        </span>
                        <span>
                          <CalendarDays size={13} />
                          {formatDate(report.created_at)}
                        </span>
                      </div>

                      {report.status === 'DITOLAK' && report.rejection_reason && (
                        <p className="admin-rejection-display">
                          Alasan penolakan: {report.rejection_reason}
                        </p>
                      )}

                      {report.assigned_to && (
                        <p className="admin-assigned-display">
                          <UserRound size={13} />
                          Petugas: {getPetugasName(report.assigned_to)}
                        </p>
                      )}
                    </div>

                    <div className="admin-report-arrow">
                      <ArrowUpRight size={19} />
                    </div>
                  </article>
                ))
              )}
            </div>

            {recentPagination.totalPages > 1 && (
              <div className="admin-pagination">
                <span>
                  Halaman {recentPage} dari {recentPagination.totalPages}
                  {' · '}Total {recentPagination.total} laporan
                </span>

                <div className="admin-pagination-actions">
                  <button
                    type="button"
                    onClick={() => handleRecentPageChange(recentPage - 1)}
                    disabled={
                      recentPage <= 1 ||
                      isRecentLoading ||
                      isSaving
                    }
                  >
                    <ChevronLeft size={17} />
                    Sebelumnya
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRecentPageChange(recentPage + 1)}
                    disabled={
                      recentPage >= recentPagination.totalPages ||
                      isRecentLoading ||
                      isSaving
                    }
                  >
                    Berikutnya
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="admin-bottom-note">
            <div className="admin-note-icon">
              <AlertCircle size={21} />
            </div>
            <div>
              <strong>Informasi data dashboard</strong>
              <p>
                Statistik, grafik, distribusi kategori, antrean tindakan,
                dan daftar laporan ditampilkan berdasarkan data yang
                tersimpan di database.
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

export default DashboardAdmin
