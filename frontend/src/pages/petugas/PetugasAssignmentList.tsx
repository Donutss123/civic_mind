
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  MapPin,
  CalendarDays,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
} from 'lucide-react'

import {
  getMyAssignmentsPaginated,
  type AssignmentBucket,
  type ReportData,
  type ReportPagination,
} from '../../services/report'

import './DashboardPetugas.css'
import './AssignmentWorkflow.css'
import './PetugasAssignmentList.css'

interface PetugasAssignmentListProps {
  bucket: Extract<AssignmentBucket, 'active' | 'completed'>
}

const ITEMS_PER_PAGE = 6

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

function getStatusLabel(report: ReportData) {
  if (report.status === 'SELESAI') {
    return 'Selesai'
  }

  if (report.status === 'DITANGANI') {
    return 'Sedang Dikerjakan'
  }

  return 'Diterima - Siap Dikerjakan'
}

export default function PetugasAssignmentList({
  bucket,
}: PetugasAssignmentListProps) {
  const [reports, setReports] = useState<ReportData[]>([])

  const [pagination, setPagination] = useState<ReportPagination>({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 1,
  })

  const [currentPage, setCurrentPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true

    const loadReports = async () => {
      setIsLoading(true)
      setErrorMessage('')

      try {
        const result = await getMyAssignmentsPaginated(
          bucket,
          currentPage,
          ITEMS_PER_PAGE,
        )

        if (!active) return

        setReports(result.reports)
        setPagination(result.pagination)

        if (result.pagination.page !== currentPage) {
          setCurrentPage(result.pagination.page)
        }
      } catch (error) {
        if (!active) return

        setReports([])

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil daftar tugas.',
        )
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadReports()

    return () => {
      active = false
    }
  }, [bucket, currentPage])

  const isCompleted = bucket === 'completed'

  const title = isCompleted ? 'Tugas Selesai' : 'Daftar Tugas'

  const emptyTitle = isCompleted
    ? 'Belum ada tugas yang selesai'
    : 'Belum ada tugas aktif'

  const emptyDescription = isCompleted
    ? 'Tugas yang sudah kamu selesaikan akan muncul di halaman ini.'
    : 'Penugasan yang sudah kamu terima akan muncul di sini sampai selesai dikerjakan.'

  const handleReload = () => {
    // Memuat ulang halaman pada periode yang sama.
    setCurrentPage(previous => previous)
    window.location.reload()
  }

  const hasPreviousPage = currentPage > 1
  const hasNextPage = currentPage < pagination.totalPages

  return (
    <div className="petugas-assignment-page">
      <div className="petugas-assignment-summary">
        <div>
          <span>
            {isCompleted ? 'RIWAYAT PEKERJAAN' : 'PEKERJAAN AKTIF'}
          </span>

          <strong>{pagination.total} Tugas</strong>

          <small>
            {isCompleted
              ? 'Jumlah seluruh tugas yang telah diselesaikan.'
              : 'Jumlah tugas yang sudah diterima dan belum selesai.'}
          </small>
        </div>

        <button
          type="button"
          className="petugas-refresh-button"
          onClick={handleReload}
          disabled={isLoading}
        >
          <RefreshCw size={15} />
          Muat Ulang
        </button>
      </div>

      {errorMessage && (
        <div
          className="petugas-message petugas-error"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      <section className="admin-panel admin-recent-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>{title}</h2>
            <p>
              {isCompleted
                ? 'Daftar pekerjaan yang sudah diselesaikan.'
                : 'Daftar penugasan yang sedang menjadi tanggung jawabmu.'}
            </p>
          </div>

          <span className="admin-view-all">
            {isLoading ? 'Memuat...' : `${pagination.total} tugas`}
          </span>
        </div>

        <div className="admin-report-list">
          {isLoading ? (
            <div className="petugas-assignment-empty">
              <p>Memuat {title.toLowerCase()}...</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="petugas-assignment-empty">
              {isCompleted ? (
                <CheckCircle2 size={30} />
              ) : (
                <ClipboardList size={30} />
              )}

              <strong>{emptyTitle}</strong>
              <p>{emptyDescription}</p>
            </div>
          ) : (
            reports.map(report => (
              <article
                className="admin-report-card"
                key={report.id}
              >
                <div className="admin-report-icon">
                  {isCompleted ? (
                    <CheckCircle2 size={21} />
                  ) : (
                    <FileText size={21} />
                  )}
                </div>

                <div className="admin-report-info">
                  <div className="admin-report-meta">
                    <span>#{report.id}</span>

                    <span
                      className={`admin-status ${
                        isCompleted
                          ? 'admin-status-done'
                          : report.status === 'DITANGANI'
                            ? 'admin-status-progress'
                            : 'admin-status-assigned'
                      }`}
                    >
                      {getStatusLabel(report)}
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

                  {isCompleted && report.completion_description && (
                    <div className="petugas-completion-description">
                      <strong>Catatan penyelesaian:</strong>
                      <p>{report.completion_description}</p>
                    </div>
                  )}

                  <div className="petugas-list-card-footer">
                    {isCompleted ? (
                      <span className="petugas-completed-label">
                        <CheckCircle2 size={15} />
                        Pekerjaan selesai
                      </span>
                    ) : (
                      <span className="petugas-active-label">
                        <ClipboardList size={15} />
                        Dalam tanggung jawab kamu
                      </span>
                    )}

                    <Link
                      to={`/petugas/laporan/${report.id}`}
                      className="petugas-detail-link"
                    >
                      {isCompleted
                        ? 'Lihat Detail'
                        : report.status === 'DITANGANI'
                          ? 'Lanjutkan Pengerjaan'
                          : 'Mulai Pengerjaan'}
                      <ArrowUpRight size={15} />
                    </Link>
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
                {' '}· {pagination.total} tugas
              </span>
            </span>

            <div className="petugas-pagination-controls">
              <button
                type="button"
                className="petugas-pagination-button"
                onClick={() => setCurrentPage(previous => previous - 1)}
                disabled={!hasPreviousPage}
              >
                <ChevronLeft size={17} />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                className="petugas-pagination-button"
                onClick={() => setCurrentPage(previous => previous + 1)}
                disabled={!hasNextPage}
              >
                <span>Berikutnya</span>
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
