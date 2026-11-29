
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  MapPin,
  PlusCircle,
  Search,
  XCircle,
  Leaf,
  ShieldCheck,
  UserCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import {
  getReportsPaginated,
  getCategories,
  type ReportData,
  type Category,
  type ReportPagination,
} from '../../services/report'
import './RiwayatLaporan.css'

const PAGE_SIZE = 5

type ReportStatus =
  | 'BARU'
  | 'TERVERIFIKASI'
  | 'DITUGASKAN'
  | 'DITANGANI'
  | 'SELESAI'
  | 'DITOLAK'

type FilterStatus = 'SEMUA' | ReportStatus

interface HistoryReport {
  id: string
  title: string
  category: string
  location: string
  date: string
  createdAt: string
  status: ReportStatus
  rejection_reason?: string | null
}

const filters: FilterStatus[] = [
  'SEMUA',
  'BARU',
  'TERVERIFIKASI',
  'DITUGASKAN',
  'DITANGANI',
  'SELESAI',
  'DITOLAK',
]

function mapReportStatus(status: string): ReportStatus {
  switch (status) {
    case 'BARU':
    case 'TERVERIFIKASI':
    case 'DITUGASKAN':
    case 'DITANGANI':
    case 'SELESAI':
    case 'DITOLAK':
      return status
    default:
      return 'BARU'
  }
}

function getStatusLabel(status: ReportStatus): string {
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
  }
}

function getStatusClass(status: ReportStatus) {
  switch (status) {
    case 'BARU':
      return 'history-status-new'
    case 'TERVERIFIKASI':
      return 'history-status-verified'
    case 'DITUGASKAN':
      return 'history-status-assigned'
    case 'DITANGANI':
      return 'history-status-progress'
    case 'SELESAI':
      return 'history-status-done'
    case 'DITOLAK':
      return 'history-status-rejected'
  }
}

function getStatusIcon(status: ReportStatus) {
  switch (status) {
    case 'BARU':
      return <Clock3 size={15} />
    case 'TERVERIFIKASI':
      return <ShieldCheck size={15} />
    case 'DITUGASKAN':
      return <UserCheck size={15} />
    case 'DITANGANI':
      return <Clock3 size={15} />
    case 'SELESAI':
      return <CheckCircle2 size={15} />
    case 'DITOLAK':
      return <XCircle size={15} />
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

function RiwayatLaporan() {
  const [reports, setReports] = useState<HistoryReport[]>([])
  const [activeFilter, setActiveFilter] =
    useState<FilterStatus>('SEMUA')
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [pagination, setPagination] = useState<ReportPagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    const fetchCategories = async () => {
      try {
        const categoryData = await getCategories()

        if (isMounted) {
          setCategories(categoryData)
        }
      } catch (error) {
        console.error('Gagal mengambil kategori:', error)
      }
    }

    void fetchCategories()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const fetchReports = async () => {
      setIsLoading(true)
      setMessage('')

      try {
        const result = await getReportsPaginated(
          currentPage,
          PAGE_SIZE,
        )

        if (!isMounted) return

        const categoryMap = new Map<string, string>(
          categories.map((category: Category) => [
            String(category.id),
            category.name,
          ]),
        )

        const formattedReports: HistoryReport[] = result.reports.map(
          (report: ReportData) => ({
            id: String(report.id),
            title: report.title,
            category:
              report.category_name ||
              categoryMap.get(String(report.category_id)) ||
              'Lainnya',
            location: report.location,
            date: formatDate(report.created_at),
            createdAt: report.created_at,
            status: mapReportStatus(report.status),
            rejection_reason: report.rejection_reason,
          }),
        )

        setReports(formattedReports)
        setPagination(result.pagination)
      } catch (error) {
        if (isMounted) {
          setMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil data laporan.',
          )
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void fetchReports()

    return () => {
      isMounted = false
    }
  }, [currentPage, categories])

  const filteredReports = useMemo(() => {
    const searchText = search.trim().toLowerCase()

    return reports.filter((report) => {
      const matchesFilter =
        activeFilter === 'SEMUA' || report.status === activeFilter

      const matchesSearch =
        report.title.toLowerCase().includes(searchText) ||
        report.id.toLowerCase().includes(searchText) ||
        report.category.toLowerCase().includes(searchText) ||
        report.location.toLowerCase().includes(searchText) ||
        getStatusLabel(report.status).toLowerCase().includes(searchText)

      return matchesFilter && matchesSearch
    })
  }, [reports, activeFilter, search])

  const handleFilterChange = (filter: FilterStatus) => {
    setActiveFilter(filter)
    setCurrentPage(1)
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
    <main className="history-page">
      <div className="history-container">
        <header className="history-header">
          <Link to="/warga/dashboard" className="history-brand">
            <span className="history-brand-icon">
              <Leaf size={22} />
            </span>
            <strong>CivicMind</strong>
          </Link>

          <Link to="/warga/dashboard" className="history-back">
            <ArrowLeft size={17} />
            Dashboard
          </Link>
        </header>

        <section className="history-heading">
          <div>
            <span className="history-eyebrow">PANTAU LAPORANMU</span>
            <h1>Riwayat Laporan</h1>
            <p>
              Lihat seluruh laporan yang pernah kamu sampaikan
              dan perkembangan penanganannya.
            </p>
          </div>

          <Link to="/warga/laporan/buat" className="history-create-button">
            <PlusCircle size={18} />
            Buat Laporan
          </Link>
        </section>

        <section className="history-summary">
          <div className="history-summary-icon">
            <FileText size={22} />
          </div>
          <div>
            <span>Total laporan</span>
            <strong>{isLoading ? '—' : pagination.total}</strong>
          </div>
          <div className="history-summary-note">
            Total seluruh laporan dari database CivicMind
          </div>
        </section>

        <section className="history-list-section">
          <div className="history-section-heading">
            <div>
              <h2>Semua Laporan</h2>
              <p>Gunakan filter untuk melihat status laporan.</p>
            </div>
          </div>

          <div className="history-search">
            <Search size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari judul, kategori, atau lokasi di halaman ini..."
              aria-label="Cari laporan di halaman ini"
            />
          </div>

          <div className="history-filters" aria-label="Filter status laporan">
            {filters.map((filter) => (
              <button
                type="button"
                key={filter}
                className={`history-filter ${
                  activeFilter === filter ? 'active' : ''
                }`}
                aria-pressed={activeFilter === filter}
                onClick={() => handleFilterChange(filter)}
              >
                {filter === 'SEMUA'
                  ? 'Semua'
                  : getStatusLabel(filter)}
              </button>
            ))}
          </div>

          <div className="history-results">
            <span>
              Menampilkan{' '}
              <strong>{isLoading ? '—' : filteredReports.length}</strong>
              {' '}dari{' '}
              <strong>{pagination.total}</strong> laporan
              {!isLoading && pagination.total > 0 && (
                <> ({startItem}–{endItem})</>
              )}
            </span>
          </div>

          <div className="history-report-list">
            {isLoading ? (
              <div className="history-empty">
                <div>
                  <Clock3 size={27} />
                </div>
                <strong>Memuat laporan...</strong>
                <p>Mohon tunggu sebentar.</p>
              </div>
            ) : message ? (
              <div className="history-empty">
                <div>
                  <XCircle size={27} />
                </div>
                <strong>Gagal mengambil laporan</strong>
                <p>{message}</p>
              </div>
            ) : filteredReports.length > 0 ? (
              filteredReports.map((report) => (
                <Link
                  to={`/warga/riwayat/${report.id}`}
                  className="history-report-card"
                  key={report.id}
                  aria-label={`Lihat detail ${report.title}`}
                >
                  <div className="history-report-icon">
                    <FileText size={22} />
                  </div>

                  <div className="history-report-content">
                    <div className="history-report-top">
                      <span className="history-report-id">
                        #{report.id}
                      </span>
                      <span
                        className={`history-status ${getStatusClass(report.status)}`}
                      >
                        {getStatusIcon(report.status)}
                        {getStatusLabel(report.status)}
                      </span>
                    </div>

                    <h3>{report.title}</h3>

                    <div className="history-report-details">
                      <span>{report.category}</span>
                      <span>
                        <MapPin size={14} />
                        {report.location}
                      </span>
                      <span>
                        <CalendarDays size={14} />
                        {report.date}
                      </span>
                    </div>

                    {report.status === 'DITOLAK' &&
                      report.rejection_reason && (
                        <div className="history-rejection-reason">
                          <strong>Alasan penolakan:</strong>
                          <p>{report.rejection_reason}</p>
                        </div>
                      )}
                  </div>

                  <div className="history-report-arrow">
                    <ArrowUpRight size={19} />
                  </div>
                </Link>
              ))
            ) : (
              <div className="history-empty">
                <div>
                  <FileText size={27} />
                </div>
                <strong>Laporan tidak ditemukan di halaman ini</strong>
                <p>
                  Coba ubah kata pencarian atau pilih filter status lainnya.
                </p>
              </div>
            )}
          </div>

          {pagination.totalPages > 1 && (
            <div className="history-pagination">
              <span>
                Halaman {pagination.page} dari {pagination.totalPages}
              </span>

              <div className="history-pagination-actions">
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1 || isLoading}
                >
                  <ChevronLeft size={18} />
                  Sebelumnya
                </button>

                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={
                    currentPage >= pagination.totalPages || isLoading
                  }
                >
                  Berikutnya
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}
        </section>

        <footer className="history-footer">
          <Leaf size={16} />
          <span>Bersama membangun lingkungan yang lebih baik.</span>
        </footer>
      </div>
    </main>
  )
}

export default RiwayatLaporan
