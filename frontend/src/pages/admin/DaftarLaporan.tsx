import { useCallback, useEffect, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  MapPin,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import {
  getAdminReportsPaginated,
  type ReportData,
  type ReportPagination,
  type ReportStatus,
} from '../../services/report'

const PAGE_SIZE = 8

const groups = [
  {
    key: 'active',
    label: 'Belum Selesai',
    hint: 'Laporan baru, terverifikasi, atau sedang dalam proses penanganan.',
    statuses: [
      'BARU',
      'TERVERIFIKASI',
      'DITUGASKAN',
      'DITANGANI',
    ] as ReportStatus[],
  },
  {
    key: 'done',
    label: 'Selesai',
    hint: 'Laporan yang sudah ditangani dan dinyatakan selesai.',
    statuses: ['SELESAI'] as ReportStatus[],
  },
  {
    key: 'rejected',
    label: 'Ditolak',
    hint: 'Laporan yang tidak dapat diproses setelah pemeriksaan admin.',
    statuses: ['DITOLAK'] as ReportStatus[],
  },
] as const

const initialPagination: ReportPagination = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
}

const statusClass = (status: ReportStatus) =>
  `admin-status-v2 status-${status.toLowerCase()}`

const dateLabel = (value: string) => {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Tanggal tidak tersedia'
    : date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
}

type GroupKey = typeof groups[number]['key']

export default function DaftarLaporan() {
  const [group, setGroup] = useState<GroupKey>('active')

  const [reports, setReports] = useState<ReportData[]>([])

  const [pagination, setPagination] =
    useState<ReportPagination>(initialPagination)

  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const selectedGroup =
    groups.find((item) => item.key === group) ?? groups[0]

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const result = await getAdminReportsPaginated(
        page,
        PAGE_SIZE,
        [...selectedGroup.statuses]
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
          : 'Gagal mengambil daftar laporan.'
      )
    } finally {
      setLoading(false)
    }
  }, [page, selectedGroup])

  useEffect(() => {
    void load()
  }, [load])

  const changeGroup = (next: GroupKey) => {
    setGroup(next)
    setPage(1)
  }

  return (
    <AdminLayout
      title="Daftar Laporan"
      subtitle="Telusuri laporan warga berdasarkan tahap penanganan dan status penyelesaiannya."
    >
      <section className="admin-panel-v2">
        <div className="admin-toolbar-v2">
          <div className="admin-tabs-v2">
            {groups.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`admin-tab-v2 ${
                  group === item.key ? 'active' : ''
                }`}
                onClick={() => changeGroup(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="admin-panel-tag-v2">
            {pagination.total} laporan
          </span>
        </div>

        <div className="admin-panel-heading-v2">
          <div>
            <h2>{selectedGroup.label}</h2>
            <p>{selectedGroup.hint}</p>
          </div>
        </div>

        {error && (
          <div className="admin-error-v2" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="admin-empty-v2">
            Memuat daftar laporan...
          </div>
        ) : reports.length === 0 ? (
          <div className="admin-empty-v2">
            Belum ada laporan pada kategori ini.
          </div>
        ) : (
          <div className="admin-list-v2">
            {reports.map((report) => (
              <article
                className="admin-report-card-v2"
                key={report.id}
              >
                <div className="admin-report-icon-v2">
                  <FileText size={20} />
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
                      className="admin-button-v2"
                      to={`/admin/laporan/${report.id}`}
                    >
                      Lihat Detail
                    </Link>
                  </div>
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
    </AdminLayout>
  )
}