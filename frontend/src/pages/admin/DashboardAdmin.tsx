
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import {
  getAdminMonthlyStats,
  type AdminMonthlyStatistics,
} from '../../services/adminStats'
import './DashboardAdminMonthly.css'

const categoryColors = [
  '#07834f',
  '#0e7490',
  '#d97706',
  '#7c3aed',
  '#db5275',
  '#2563eb',
]

function getCurrentMonthKey() {
  const now = new Date()

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`
}

function formatMonthTitle(value: string) {
  const [year, month] = value.split('-').map(Number)
  const date = new Date(year, month - 1, 1)

  return date.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  })
}

function moveMonth(value: string, amount: number) {
  const [year, month] = value.split('-').map(Number)
  const date = new Date(year, month - 1 + amount, 1)

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, '0')}`
}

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
  icon: ReactNode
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

export default function DashboardAdmin() {
  const currentMonth = getCurrentMonthKey()

  const [selectedMonth, setSelectedMonth] =
    useState(currentMonth)

  const [statistics, setStatistics] =
    useState<AdminMonthlyStatistics | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    getAdminMonthlyStats(selectedMonth)
      .then((data) => {
        if (active) setStatistics(data)
      })
      .catch((err: unknown) => {
        if (active) {
          setStatistics(null)
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal mengambil statistik bulanan.'
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedMonth])

  const monthTitle = formatMonthTitle(selectedMonth)
  const summary = statistics?.summary

  const dailyReports = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number)
    const daysInMonth = new Date(year, month, 0).getDate()

    const totalsByDay = new Map(
      (statistics?.byDay ?? []).map((item) => [
        item.day,
        item.total,
      ])
    )

    return Array.from({ length: daysInMonth }, (_, index) => ({
      day: index + 1,
      total: totalsByDay.get(index + 1) ?? 0,
    }))
  }, [statistics, selectedMonth])

  const categories = statistics?.byCategory ?? []
  const total = summary?.total ?? 0

  const maxDailyTotal = Math.max(
    1,
    ...dailyReports.map((item) => item.total)
  )

  let running = 0

  const donut = categories
    .map((item, index) => {
      const start = running

      running += total > 0
        ? (item.total / total) * 100
        : 0

      return `${
        categoryColors[index % categoryColors.length]
      } ${start}% ${running}%`
    })
    .join(', ')

  const changeSelectedMonth = (amount: number) => {
    setSelectedMonth((previous) =>
      moveMonth(previous, amount)
    )
  }

  return (
    <AdminLayout
      title="Dashboard Admin 👋"
      subtitle="Pantau laporan dan kategori berdasarkan periode bulanan."
    >
      <section className="admin-month-control-v2">
        <div className="admin-month-control-info-v2">
          <span>PERIODE STATISTIK</span>
          <strong>{monthTitle}</strong>
          <small>
            Pilih bulan untuk melihat laporan dan kategori pada periode tersebut.
          </small>
        </div>

        <div className="admin-month-picker-v2">
          <button
            type="button"
            aria-label="Lihat bulan sebelumnya"
            title="Bulan sebelumnya"
            onClick={() => changeSelectedMonth(-1)}
          >
            <ChevronLeft size={18} />
          </button>

          <input
            type="month"
            value={selectedMonth}
            max={currentMonth}
            onChange={(event) => {
              if (event.target.value) {
                setSelectedMonth(event.target.value)
              }
            }}
            aria-label="Pilih bulan statistik"
          />

          <button
            type="button"
            aria-label="Lihat bulan berikutnya"
            title="Bulan berikutnya"
            disabled={selectedMonth >= currentMonth}
            onClick={() => changeSelectedMonth(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      {error && (
        <div className="admin-error-v2" role="alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-empty-v2">
          Memuat statistik {monthTitle}...
        </div>
      ) : statistics ? (
        <>
          <section className="admin-stats-v2">
            <StatCard
              title="Total Laporan"
              value={summary?.total ?? 0}
              description={`Pada ${monthTitle}`}
              icon={<FileText size={21} />}
              tone="green"
            />

            <StatCard
              title="Menunggu Verifikasi"
              value={summary?.baru ?? 0}
              description="Status BARU"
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
              description="Status SELESAI"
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
                    Jumlah laporan berdasarkan tanggal pada {monthTitle}
                  </p>
                </div>

                <span className="admin-panel-tag-v2">
                  {total} Laporan
                </span>
              </div>

              {total === 0 ? (
                <div className="admin-month-empty-v2">
                  <CalendarDays size={25} />
                  <strong>Belum ada laporan</strong>
                  <span>
                    Tidak ada laporan yang tercatat pada {monthTitle}.
                  </span>
                </div>
              ) : (
                <div className="admin-month-chart-scroll-v2">
                  <div
                    className="admin-month-chart-grid-v2"
                    style={{
                      gridTemplateColumns:
                        `repeat(${dailyReports.length}, minmax(13px, 1fr))`,
                    }}
                  >
                    {dailyReports.map((item) => (
                      <div
                        className="admin-month-day-column-v2"
                        key={item.day}
                        title={`${item.total} laporan pada tanggal ${item.day}`}
                      >
                        <div className="admin-month-bar-track-v2">
                          <div
                            className="admin-month-bar-v2"
                            style={{
                              height: item.total === 0
                                ? '0%'
                                : `${Math.max(
                                    3,
                                    (item.total / maxDailyTotal) * 100
                                  )}%`,
                            }}
                          />
                        </div>

                        <span>{item.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="admin-month-chart-footer-v2">
                <span>Hari ke-1</span>
                <span>Hari ke-{dailyReports.length}</span>
              </div>
            </article>

            <article className="admin-panel-v2">
              <div className="admin-panel-heading-v2">
                <div>
                  <h2>Kategori Laporan</h2>
                  <p>
                    Distribusi kategori pada {monthTitle}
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
                      key={category.id ?? category.name ?? index}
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
                        {category.name}
                      </span>

                      <strong>
                        {total > 0
                          ? Math.round(
                              (category.total / total) * 100
                            )
                          : 0}
                        %
                      </strong>

                      <small className="admin-category-count-v2">
                        ({category.total})
                      </small>
                    </div>
                  ))}

                  {categories.length === 0 && (
                    <span className="admin-hint-v2">
                      Belum ada data kategori pada bulan ini.
                    </span>
                  )}
                </div>
              </div>
            </article>
          </section>

          <div className="admin-hint-v2 admin-month-note-v2">
            <CalendarDays
              size={14}
              style={{ verticalAlign: 'middle' }}
            />{' '}
            Statistik menampilkan data laporan yang dibuat pada{' '}
            <strong>{monthTitle}</strong>. Gunakan pemilih bulan
            untuk melihat periode sebelumnya.
          </div>
        </>
      ) : null}
    </AdminLayout>
  )
}
