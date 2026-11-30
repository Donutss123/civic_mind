import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  TrendingUp,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import {
  getReportStats,
  type ReportStatistics,
} from '../../services/report'

const categoryColors = [
  '#07834f',
  '#0e7490',
  '#d97706',
  '#7c3aed',
  '#db5275',
  '#2563eb',
]

function StatCard({
  title,
  value,
  description,
  icon,
  tone,
}: {
  title: string
  value: number
  description: string
  icon: React.ReactNode
  tone: 'green' | 'orange' | 'blue' | 'purple'
}) {
  return (
    <article className="admin-stat-card-v2">
      <div className={`admin-stat-icon-v2 ${tone}`}>
        {icon}
      </div>

      <div className="admin-stat-info-v2">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
    </article>
  )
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
      month: date.toLocaleDateString('id-ID', {
        month: 'short',
      }),
      year: date.getFullYear(),
      monthIndex: date.getMonth() + 1,
    }
  })
}

export default function DashboardAdmin() {
  const [statistics, setStatistics] =
    useState<ReportStatistics | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getReportStats()
      .then((data) => {
        if (active) setStatistics(data)
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal mengambil statistik.'
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const summary = statistics?.summary

  const months = useMemo(() => {
    const rows = statistics?.byMonth ?? []

    return getLastSixMonths().map((item) => ({
      ...item,
      value:
        rows.find(
          (row) =>
            row.year === item.year &&
            row.month === item.monthIndex
        )?.total ?? 0,
    }))
  }, [statistics])

  const categories = statistics?.byCategory ?? []
  const total = summary?.total ?? 0

  const maxMonth = Math.max(
    1,
    ...months.map((item) => item.value)
  )

  let running = 0

  const donut = categories
    .map((item, index) => {
      const start = running

      running +=
        total > 0
          ? (item.total / total) * 100
          : 0

      return `${
        categoryColors[index % categoryColors.length]
      } ${start}% ${running}%`
    })
    .join(', ')

  return (
    <AdminLayout
      title="Dashboard Admin 👋"
      subtitle="Pantau ringkasan laporan dan perkembangan penanganan masalah di lingkungan desa."
    >
      {error && (
        <div className="admin-error-v2">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-empty-v2">
          Memuat statistik dashboard...
        </div>
      ) : (
        <>
          <section className="admin-stats-v2">
            <StatCard
              title="Total Laporan"
              value={summary?.total ?? 0}
              description="Seluruh laporan masuk"
              icon={<FileText size={21} />}
              tone="green"
            />

            <StatCard
              title="Menunggu Verifikasi"
              value={summary?.baru ?? 0}
              description="Perlu pemeriksaan admin"
              icon={<Clock3 size={21} />}
              tone="orange"
            />

            <StatCard
              title="Sedang Ditangani"
              value={
                (summary?.ditugaskan ?? 0) +
                (summary?.ditangani ?? 0)
              }
              description="Ditugaskan dan diproses"
              icon={<TrendingUp size={21} />}
              tone="blue"
            />

            <StatCard
              title="Selesai"
              value={summary?.selesai ?? 0}
              description="Penanganan diselesaikan"
              icon={<CheckCircle2 size={21} />}
              tone="purple"
            />
          </section>

          <section className="admin-chart-grid-v2">
            <article className="admin-panel-v2">
              <div className="admin-panel-heading-v2">
                <div>
                  <h2>Grafik Laporan</h2>
                  <p>
                    Jumlah laporan selama enam bulan terakhir
                  </p>
                </div>

                <span className="admin-panel-tag-v2">
                  6 Bulan
                </span>
              </div>

              <div className="admin-bar-chart-v2">
                <div className="admin-chart-y-v2">
                  <span>{maxMonth}</span>
                  <span>{Math.round(maxMonth * 0.75)}</span>
                  <span>{Math.round(maxMonth * 0.5)}</span>
                  <span>{Math.round(maxMonth * 0.25)}</span>
                  <span>0</span>
                </div>

                <div className="admin-chart-bars-v2">
                  {months.map((item) => (
                    <div
                      className="admin-chart-column-v2"
                      key={`${item.year}-${item.monthIndex}`}
                    >
                      <div className="admin-chart-bar-area-v2">
                        <div
                          className="admin-chart-bar-v2"
                          style={{
                            height: `${
                              item.value === 0
                                ? 0
                                : Math.max(
                                    3,
                                    (item.value / maxMonth) * 100
                                  )
                            }%`,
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

            <article className="admin-panel-v2">
              <div className="admin-panel-heading-v2">
                <div>
                  <h2>Kategori Laporan</h2>
                  <p>
                    Distribusi laporan berdasarkan kategori
                  </p>
                </div>
              </div>

              <div className="admin-category-content-v2">
                <div
                  className="admin-donut-v2"
                  style={{
                    background: donut
                      ? `conic-gradient(${donut})`
                      : '#e5eee9',
                  }}
                >
                  <div className="admin-donut-center-v2">
                    <strong>{total}</strong>
                    <span>Laporan</span>
                  </div>
                </div>

                <div className="admin-category-legend-v2">
                  {categories.map((category, index) => (
                    <div
                      className="admin-category-item-v2"
                      key={
                        category.id ??
                        category.name ??
                        index
                      }
                    >
                      <span
                        className="admin-category-dot-v2"
                        style={{
                          background:
                            categoryColors[
                              index % categoryColors.length
                            ],
                        }}
                      />

                      <span className="admin-category-name-v2">
                        {category.name || 'Tanpa kategori'}
                      </span>

                      <strong>
                        {total > 0
                          ? Math.round(
                              (category.total / total) * 100
                            )
                          : 0}
                        %
                      </strong>
                    </div>
                  ))}

                  {categories.length === 0 && (
                    <span className="admin-hint-v2">
                      Belum ada data kategori.
                    </span>
                  )}
                </div>
              </div>
            </article>
          </section>

          <div className="admin-hint-v2" style={{ marginTop: 16 }}>
            <CalendarDays
              size={13}
              style={{ verticalAlign: 'middle' }}
            />{' '}
            Statistik diambil langsung dari data laporan yang
            tersimpan.
          </div>
        </>
      )}
    </AdminLayout>
  )
}