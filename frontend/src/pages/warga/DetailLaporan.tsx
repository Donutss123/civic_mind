
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Leaf,
  MapPin,
  ShieldCheck,
  UserCheck,
  Wrench,
  XCircle,
  Image as ImageIcon,
  RefreshCw,
  UserRound,
  Upload,
  Camera,
} from 'lucide-react'

import {
  getReportById,
  getPetugas,
  updateReportStatus,
  assignReport,
  getReportPhotos,
  uploadReportPhoto,
  type ReportData,
  type Petugas,
  type ReportStatus,
  type ReportPhoto,
  type ReportPhotoType,
} from '../../services/report'

import { getStoredUser } from '../../services/auth'
import { useConfirmDialog } from '../../components/ConfirmDialog'
import './DetailLaporan.css'

type UserRole = 'warga' | 'admin' | 'petugas'

const progressSteps = [
  {
    status: 'BARU',
    title: 'Laporan diterima',
    description: 'Laporan berhasil dikirim dan menunggu pemeriksaan admin.',
    icon: <FileText size={18} />,
  },
  {
    status: 'TERVERIFIKASI',
    title: 'Laporan terverifikasi',
    description: 'Laporan telah diperiksa dan dinyatakan valid oleh admin.',
    icon: <ShieldCheck size={18} />,
  },
  {
    status: 'DITUGASKAN',
    title: 'Petugas ditugaskan',
    description: 'Laporan telah diberikan kepada petugas untuk ditangani.',
    icon: <UserCheck size={18} />,
  },
  {
    status: 'DITANGANI',
    title: 'Laporan sedang ditangani',
    description: 'Petugas sedang melakukan penanganan laporan.',
    icon: <Wrench size={18} />,
  },
  {
    status: 'SELESAI',
    title: 'Laporan selesai',
    description: 'Penanganan laporan telah dinyatakan selesai.',
    icon: <CheckCircle2 size={18} />,
  },
]

function getStatusLabel(status: ReportStatus): string {
  const labels: Record<ReportStatus, string> = {
    BARU: 'Menunggu Verifikasi',
    DITOLAK: 'Ditolak',
    TERVERIFIKASI: 'Terverifikasi',
    DITUGASKAN: 'Menunggu Petugas',
    DITANGANI: 'Sedang Ditangani',
    SELESAI: 'Selesai',
  }

  return labels[status]
}

function getStatusClass(status: ReportStatus): string {
  const classes: Record<ReportStatus, string> = {
    BARU: 'detail-status-new',
    DITOLAK: 'detail-status-rejected',
    TERVERIFIKASI: 'detail-status-verified',
    DITUGASKAN: 'detail-status-assigned',
    DITANGANI: 'detail-status-progress',
    SELESAI: 'detail-status-done',
  }

  return classes[status]
}

function formatDate(date: string | null | undefined): string {
  if (!date) return '-'

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) return '-'

  return parsedDate.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function DetailLaporan() {
  const { id } = useParams<{ id: string }>()
  const { confirm, dialog } = useConfirmDialog()

  const user = getStoredUser()
  const role = user?.role as UserRole | undefined

  const [report, setReport] = useState<ReportData | null>(null)
  const [petugasList, setPetugasList] = useState<Petugas[]>([])
  const [photos, setPhotos] = useState<ReportPhoto[]>([])

  const [selectedPetugas, setSelectedPetugas] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [cancellationReason, setCancellationReason] = useState('')
  const [completionDescription, setCompletionDescription] = useState('')

  const [beforePhoto, setBeforePhoto] = useState<File | null>(null)
  const [completionPhoto, setCompletionPhoto] = useState<File | null>(null)
  const [beforePreview, setBeforePreview] = useState('')
  const [completionPreview, setCompletionPreview] = useState('')

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [photoError, setPhotoError] = useState(false)
  const [message, setMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const backPath =
    role === 'admin'
      ? '/admin/dashboard'
      : role === 'petugas'
        ? '/petugas/dashboard'
        : '/warga/riwayat'

  const backLabel =
    role === 'admin'
      ? 'Dashboard Admin'
      : role === 'petugas'
        ? 'Dashboard Petugas'
        : 'Riwayat Laporan'

  const beforePhotoData = photos.find(
    (photo) => photo.photo_type === 'PROGRESS',
  )

  const completionPhotoData = photos.find(
    (photo) => photo.photo_type === 'COMPLETION',
  )

  const beforePhotoUploaded = Boolean(beforePhotoData)
  const completionPhotoUploaded = Boolean(completionPhotoData)

  // ==================== AMBIL DETAIL LAPORAN ====================

  const fetchReport = async () => {
    if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
      setMessage('ID laporan tidak valid.')
      setReport(null)
      setIsLoading(false)
      return
    }

    try {
      setIsLoading(true)
      setMessage('')

      const data = await getReportById(id)
      const photoData = await getReportPhotos(id)

      setReport(data)
      setPhotos(photoData)
      setSelectedPetugas(data.assigned_to || '')
      setPhotoError(false)

      if (data.completion_description) {
        setCompletionDescription(data.completion_description)
      }
    } catch (error) {
      setReport(null)
      setPhotos([])

      setMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil detail laporan.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadReport = async () => {
      if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
        setMessage('ID laporan tidak valid.')
        setIsLoading(false)
        return
      }

      try {
        setIsLoading(true)

        const data = await getReportById(id)
        const photoData = await getReportPhotos(id)

        if (!active) return

        setReport(data)
        setPhotos(photoData)
        setSelectedPetugas(data.assigned_to || '')

        if (data.completion_description) {
          setCompletionDescription(data.completion_description)
        }
      } catch (error) {
        if (!active) return

        setMessage(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil detail laporan.',
        )
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadReport()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (role !== 'admin') return

    let active = true

    getPetugas()
      .then((data) => {
        if (active) setPetugasList(data)
      })
      .catch((error) => {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil daftar petugas.',
          )
        }
      })

    return () => {
      active = false
    }
  }, [role])

  useEffect(() => {
    return () => {
      if (beforePreview) URL.revokeObjectURL(beforePreview)
      if (completionPreview) URL.revokeObjectURL(completionPreview)
    }
  }, [beforePreview, completionPreview])

  // ==================== PILIH FOTO ====================

  const handleSelectPhoto = (
    file: File | undefined,
    type: ReportPhotoType,
  ) => {
    setMessage('')
    setSuccessMessage('')

    if (!file) return

    if (!file.type.startsWith('image/')) {
      setMessage('File harus berupa gambar.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage('Ukuran foto maksimal 5 MB.')
      return
    }

    const previewUrl = URL.createObjectURL(file)

    if (type === 'PROGRESS') {
      setBeforePhoto(file)

      setBeforePreview((oldPreview) => {
        if (oldPreview) URL.revokeObjectURL(oldPreview)
        return previewUrl
      })
    } else {
      setCompletionPhoto(file)

      setCompletionPreview((oldPreview) => {
        if (oldPreview) URL.revokeObjectURL(oldPreview)
        return previewUrl
      })
    }
  }

  // ==================== UNGGAH FOTO ====================

  const handleUploadPhoto = async (type: ReportPhotoType) => {
    if (!report) return

    const selectedPhoto =
      type === 'PROGRESS' ? beforePhoto : completionPhoto

    if (!selectedPhoto) {
      setMessage('Pilih foto terlebih dahulu.')
      return
    }

    if (
      type === 'COMPLETION' &&
      completionDescription.trim().length < 10
    ) {
      setMessage('Catatan penyelesaian minimal 10 karakter.')
      return
    }

    const accepted = await confirm({
      title:
        type === 'PROGRESS'
          ? 'Unggah foto kondisi awal?'
          : 'Simpan bukti penyelesaian?',
      description:
        type === 'PROGRESS'
          ? 'Foto kondisi awal akan disimpan sebagai bukti sebelum pengerjaan dimulai.'
          : 'Foto dan catatan penyelesaian akan disimpan sebagai bukti akhir penanganan.',
      confirmText: 'Ya, unggah foto',
      tone: 'primary',
    })

    if (!accepted) return

    try {
      setIsSaving(true)
      setMessage('')
      setSuccessMessage('')

      await uploadReportPhoto(
        report.id,
        selectedPhoto,
        type,
        type === 'COMPLETION'
          ? completionDescription.trim()
          : undefined,
      )

      if (type === 'PROGRESS') {
        setBeforePhoto(null)
        setBeforePreview('')
        setSuccessMessage('Foto kondisi awal berhasil diunggah.')
      } else {
        setCompletionPhoto(null)
        setCompletionPreview('')

        setSuccessMessage(
          'Foto dan catatan penyelesaian berhasil disimpan.',
        )
      }

      await fetchReport()
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengunggah foto.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  // ==================== UBAH STATUS ====================

  const handleUpdateStatus = async (status: ReportStatus) => {
    if (!report) return

    if (status === 'DITOLAK' && rejectionReason.trim().length < 5) {
      setMessage('Alasan penolakan minimal 5 karakter.')
      return
    }

    if (status === 'DITANGANI' && !beforePhotoUploaded) {
      setMessage('Unggah foto kondisi awal sebelum memulai pengerjaan.')
      return
    }

    if (
      status === 'DITUGASKAN' &&
      report.status === 'DITANGANI' &&
      cancellationReason.trim().length < 10
    ) {
      setMessage('Alasan pembatalan pengerjaan minimal 10 karakter.')
      return
    }

    if (
      status === 'SELESAI' &&
      (!completionPhotoUploaded ||
        completionDescription.trim().length < 10)
    ) {
      setMessage(
        'Foto dan catatan penyelesaian harus sudah diunggah sebelum laporan diselesaikan.',
      )
      return
    }

    const actionDialog = {
      TERVERIFIKASI: {
        title: 'Verifikasi laporan?',
        description:
          'Laporan ini akan dinyatakan valid dan dapat dilanjutkan ke proses penugasan.',
        confirmText: 'Ya, verifikasi',
        tone: 'success' as const,
      },
      DITOLAK: {
        title: 'Tolak laporan ini?',
        description: `Laporan akan ditolak dengan alasan: "${rejectionReason.trim()}". Tindakan ini akan tercatat pada riwayat laporan warga.`,
        confirmText: 'Ya, tolak laporan',
        tone: 'danger' as const,
      },
      DITANGANI: {
        title: 'Mulai pengerjaan?',
        description:
          'Status laporan akan berubah menjadi sedang ditangani. Pastikan foto kondisi awal sudah diunggah.',
        confirmText: 'Ya, mulai pengerjaan',
        tone: 'primary' as const,
      },
      DITUGASKAN: {
        title: 'Batalkan pengerjaan?',
        description: `Laporan akan dikembalikan ke daftar tugas dengan alasan: "${cancellationReason.trim()}".`,
        confirmText: 'Ya, batalkan pengerjaan',
        tone: 'danger' as const,
      },
      SELESAI: {
        title: 'Selesaikan laporan?',
        description:
          'Pastikan pekerjaan sudah benar-benar selesai dan foto serta catatan penyelesaian sudah tersimpan.',
        confirmText: 'Ya, tandai selesai',
        tone: 'success' as const,
      },
      BARU: {
        title: 'Perbarui status laporan?',
        description:
          'Pastikan perubahan status yang dipilih sudah benar.',
        confirmText: 'Ya, lanjutkan',
        tone: 'primary' as const,
      },
    }[status]

    const accepted = await confirm(actionDialog)

    if (!accepted) return

    try {
      setIsSaving(true)
      setMessage('')
      setSuccessMessage('')

      await updateReportStatus(
        report.id,
        status,
        status === 'DITOLAK' ? rejectionReason.trim() : undefined,
        status === 'DITUGASKAN' && report.status === 'DITANGANI'
          ? cancellationReason.trim()
          : undefined,
      )

      setSuccessMessage(
        status === 'DITUGASKAN'
          ? 'Pengerjaan dibatalkan. Laporan dikembalikan ke daftar tugas.'
          : 'Status laporan berhasil diperbarui.',
      )

      setRejectionReason('')
      setCancellationReason('')

      await fetchReport()
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui status laporan.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  // ==================== TUGASKAN PETUGAS ====================

  const handleAssignPetugas = async () => {
    if (!report || !selectedPetugas) {
      setMessage('Pilih petugas terlebih dahulu.')
      return
    }

    const selectedOfficerName =
      petugasList.find(
        (petugas) => String(petugas.id) === String(selectedPetugas),
      )?.name || 'petugas terpilih'

    const accepted = await confirm({
      title: 'Tugaskan laporan?',
      description: `Laporan ini akan diberikan kepada ${selectedOfficerName} untuk ditangani.`,
      confirmText: 'Ya, tugaskan',
      tone: 'primary',
    })

    if (!accepted) return

    try {
      setIsSaving(true)
      setMessage('')
      setSuccessMessage('')

      await assignReport(report.id, Number(selectedPetugas))

      setSuccessMessage('Petugas berhasil ditugaskan.')
      await fetchReport()
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menugaskan petugas.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  // ==================== TAMPILAN LOADING ====================

  if (isLoading) {
    return (
      <main className="detail-page">
        <div className="detail-container">
          <div className="detail-not-found">
            <Clock3 size={30} />
            <h1>Memuat detail laporan...</h1>
            <p>Mohon tunggu sebentar.</p>
          </div>
        </div>
      </main>
    )
  }

  if (!report) {
    return (
      <main className="detail-page">
        <div className="detail-container">
          <div className="detail-not-found">
            <div className="detail-not-found-icon">
              <FileText size={30} />
            </div>

            <h1>Detail laporan tidak tersedia</h1>

            <p>
              {message ||
                'Laporan tidak ditemukan atau Anda tidak memiliki akses.'}
            </p>

            <Link to={backPath} className="detail-back-button">
              <ArrowLeft size={17} />
              Kembali ke {backLabel}
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const status = report.status
  const isRejected = status === 'DITOLAK'

  const currentStep = progressSteps.findIndex(
    (step) => step.status === status,
  )

  const assignedPetugas = petugasList.find(
    (petugas) => String(petugas.id) === String(report.assigned_to),
  )

  const canViewCompletionEvidence =
    role !== 'warga' || report.status === 'SELESAI'

  return (
    <main className="detail-page">
      <div className="detail-container">
        <header className="detail-header">
          <Link to={backPath} className="detail-brand">
            <span className="detail-brand-icon">
              <Leaf size={22} />
            </span>
            <strong>CivicMind</strong>
          </Link>

          <Link to={backPath} className="detail-back">
            <ArrowLeft size={17} />
            {backLabel}
          </Link>
        </header>

        <section className="detail-heading">
          <span className="detail-eyebrow">
            DETAIL LAPORAN · {role?.toUpperCase() || 'PENGGUNA'}
          </span>

          <h1>Informasi Laporan</h1>

          <p>
            {role === 'admin'
              ? 'Periksa laporan dan kelola proses verifikasi serta penugasan.'
              : role === 'petugas'
                ? 'Periksa informasi laporan dan perbarui progres penanganan.'
                : 'Pantau informasi dan perkembangan laporanmu.'}
          </p>
        </section>

        {(message || successMessage) && (
          <div className="detail-notices">
            {message && (
              <div className="detail-notice detail-notice-error">
                {message}
              </div>
            )}

            {successMessage && (
              <div className="detail-notice detail-notice-success">
                {successMessage}
              </div>
            )}
          </div>
        )}

        <div className="detail-content">
          <section className="detail-report-card">
            <div className="detail-report-top">
              <span className="detail-report-id">#{report.id}</span>

              <span className={`detail-status ${getStatusClass(status)}`}>
                {getStatusLabel(status)}
              </span>
            </div>

            <h2>{report.title}</h2>

            <div className="detail-photo-section">
              <div className="detail-photo-label">
                <ImageIcon size={16} />
                Foto Bukti Laporan
              </div>

              {report.photo_url && !photoError ? (
                <img
                  className="detail-report-photo"
                  src={report.photo_url}
                  alt={`Foto bukti laporan ${report.title}`}
                  onError={() => setPhotoError(true)}
                />
              ) : (
                <div className="detail-photo-placeholder">
                  <ImageIcon size={25} />
                  <span>
                    {photoError
                      ? 'Foto gagal dimuat.'
                      : 'Foto bukti tidak tersedia.'}
                  </span>
                </div>
              )}
            </div>

            <div className="detail-information-grid">
              <div className="detail-information-item">
                <span>Kategori</span>
                <strong>{report.category_name || 'Tidak tersedia'}</strong>
              </div>

              <div className="detail-information-item">
                <span>Tanggal laporan</span>
                <strong>
                  <CalendarDays size={15} />
                  {formatDate(report.created_at)}
                </strong>
              </div>

              <div className="detail-information-item">
                <span>Lokasi kejadian</span>
                <strong>
                  <MapPin size={15} />
                  {report.location}
                </strong>
              </div>

              <div className="detail-information-item">
                <span>Deskripsi warga</span>
                <strong>{report.description}</strong>
              </div>

              {role !== 'warga' && (
                <div className="detail-information-item">
                  <span>ID Pelapor</span>
                  <strong>
                    <UserRound size={15} />
                    {report.user_id}
                  </strong>
                </div>
              )}

              {report.verified_at && (
                <div className="detail-information-item">
                  <span>Tanggal verifikasi</span>
                  <strong>
                    <ShieldCheck size={15} />
                    {formatDate(report.verified_at)}
                  </strong>
                </div>
              )}

              {report.assigned_to && (
                <div className="detail-information-item">
                  <span>Petugas ditugaskan</span>
                  <strong>
                    <UserCheck size={15} />
                    {assignedPetugas?.name ||
                      `ID Petugas: ${report.assigned_to}`}
                  </strong>
                </div>
              )}
            </div>

            {isRejected && (
              <section className="detail-rejected-card">
                <div className="detail-rejected-icon">
                  <XCircle size={24} />
                </div>

                <div>
                  <span>STATUS LAPORAN</span>
                  <h2>Laporan ditolak</h2>
                  <p>
                    {report.rejection_reason ||
                      'Laporan ini telah ditolak oleh pengelola.'}
                  </p>
                </div>
              </section>
            )}

            {canViewCompletionEvidence && photos.length > 0 && (
              <section className="detail-photo-section">
                <div className="detail-photo-label">
                  <Camera size={16} />
                  Bukti Foto Penanganan
                </div>

                {beforePhotoData && (
                  <div className="detail-progress-photo">
                    <h3>Foto Kondisi Awal</h3>

                    <img
                      className="detail-report-photo"
                      src={beforePhotoData.photo_url}
                      alt="Foto kondisi awal"
                    />

                    <small>
                      Diunggah pada {formatDate(beforePhotoData.created_at)}
                    </small>
                  </div>
                )}

                {completionPhotoData && (
                  <div className="detail-progress-photo">
                    <h3>Foto Setelah Pengerjaan</h3>

                    <img
                      className="detail-report-photo"
                      src={completionPhotoData.photo_url}
                      alt="Foto setelah pengerjaan"
                    />

                    <small>
                      Diunggah pada {formatDate(completionPhotoData.created_at)}
                    </small>
                  </div>
                )}

                {report.status === 'SELESAI' &&
                  report.completion_description && (
                    <div className="detail-completion-description">
                      <h3>Catatan Penyelesaian</h3>
                      <p>{report.completion_description}</p>
                    </div>
                  )}
              </section>
            )}
          </section>

          <div className="detail-right-column">
            {/* ==================== TINDAKAN ADMIN ==================== */}

            {role === 'admin' && (
              <section className="detail-timeline-card detail-action-card">
                <div className="detail-section-heading">
                  <div>
                    <h2>Tindakan Admin</h2>
                    <p>Kelola verifikasi dan penugasan laporan.</p>
                  </div>
                </div>

                {status === 'BARU' && (
                  <div className="detail-action-list">
                    <button
                      type="button"
                      className="detail-action-button detail-action-primary"
                      disabled={isSaving}
                      onClick={() => handleUpdateStatus('TERVERIFIKASI')}
                    >
                      <CheckCircle2 size={17} />
                      Verifikasi Laporan
                    </button>

                    <div className="detail-form-group">
                      <label htmlFor="rejectionReason">
                        Alasan penolakan
                      </label>

                      <textarea
                        id="rejectionReason"
                        value={rejectionReason}
                        onChange={(event) =>
                          setRejectionReason(event.target.value)
                        }
                        placeholder="Tuliskan alasan penolakan..."
                        rows={3}
                        disabled={isSaving}
                      />

                      <button
                        type="button"
                        className="detail-action-button detail-action-danger"
                        disabled={isSaving}
                        onClick={() => handleUpdateStatus('DITOLAK')}
                      >
                        <XCircle size={17} />
                        Tolak Laporan
                      </button>
                    </div>
                  </div>
                )}

                {status === 'TERVERIFIKASI' && (
                  <div className="detail-action-list">
                    <div className="detail-form-group">
                      <label htmlFor="selectedPetugas">
                        Pilih petugas
                      </label>

                      <select
                        id="selectedPetugas"
                        value={selectedPetugas}
                        onChange={(event) =>
                          setSelectedPetugas(event.target.value)
                        }
                        disabled={isSaving}
                      >
                        <option value="">-- Pilih petugas --</option>

                        {petugasList.map((petugas) => (
                          <option key={petugas.id} value={petugas.id}>
                            {petugas.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      className="detail-action-button detail-action-primary"
                      disabled={isSaving || !selectedPetugas}
                      onClick={handleAssignPetugas}
                    >
                      <UserCheck size={17} />
                      Tugaskan Petugas
                    </button>
                  </div>
                )}

                {status !== 'BARU' && status !== 'TERVERIFIKASI' && (
                  <p className="detail-action-info">
                    Tidak ada tindakan admin yang tersedia untuk status
                    laporan saat ini.
                  </p>
                )}
              </section>
            )}

            {/* ==================== TINDAKAN PETUGAS ==================== */}

            {role === 'petugas' && (
              <section className="detail-timeline-card detail-action-card">
                <div className="detail-section-heading">
                  <div>
                    <h2>Tindakan Petugas</h2>
                    <p>Ikuti tahapan penanganan laporan.</p>
                  </div>
                </div>

                {status === 'DITUGASKAN' && report.cancellation_reason && (
                  <div className="detail-notice detail-notice-error">
                    <strong>Pembatalan pengerjaan sebelumnya:</strong>
                    <p>{report.cancellation_reason}</p>
                  </div>
                )}

                {status === 'DITUGASKAN' && (
                  <div className="detail-action-list">
                    <div className="detail-form-group">
                      <label>Foto kondisi awal</label>

                      {beforePhotoUploaded ? (
                        <p className="detail-action-info">
                          <CheckCircle2 size={17} />
                          Foto kondisi awal sudah diunggah.
                        </p>
                      ) : (
                        <>
                          <label
                            htmlFor="beforePhoto"
                            className="detail-action-button"
                          >
                            <Upload size={17} />
                            Pilih Foto Kondisi Awal
                          </label>

                          <input
                            id="beforePhoto"
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={isSaving}
                            onChange={(event) =>
                              handleSelectPhoto(
                                event.target.files?.[0],
                                'PROGRESS',
                              )
                            }
                          />

                          {beforePreview && (
                            <img
                              className="detail-report-photo"
                              src={beforePreview}
                              alt="Preview foto kondisi awal"
                            />
                          )}

                          {beforePhoto && (
                            <p className="detail-action-info">
                              File dipilih: {beforePhoto.name}
                            </p>
                          )}

                          <button
                            type="button"
                            className="detail-action-button detail-action-primary"
                            disabled={isSaving || !beforePhoto}
                            onClick={() => handleUploadPhoto('PROGRESS')}
                          >
                            <Upload size={17} />
                            Unggah Foto Kondisi Awal
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      className="detail-action-button detail-action-primary"
                      disabled={isSaving || !beforePhotoUploaded}
                      onClick={() => handleUpdateStatus('DITANGANI')}
                    >
                      <Wrench size={17} />
                      Mulai Pengerjaan
                    </button>

                    {!beforePhotoUploaded && (
                      <p className="detail-action-info">
                        Unggah foto kondisi awal terlebih dahulu untuk
                        mengaktifkan tombol mulai pengerjaan.
                      </p>
                    )}
                  </div>
                )}

                {status === 'DITANGANI' && (
                  <div className="detail-action-list">
                    <div className="detail-form-group">
                      <label htmlFor="completionDescription">
                        Catatan penyelesaian pekerjaan
                      </label>

                      <textarea
                        id="completionDescription"
                        value={completionDescription}
                        onChange={(event) =>
                          setCompletionDescription(event.target.value)
                        }
                        placeholder="Jelaskan pekerjaan yang sudah dilakukan, hasilnya, dan kondisi akhir lokasi..."
                        rows={5}
                        minLength={10}
                        maxLength={2000}
                        disabled={isSaving || completionPhotoUploaded}
                      />

                      <small>
                        {completionDescription.trim().length}/2000 karakter.
                        Minimal 10 karakter.
                      </small>
                    </div>

                    <div className="detail-form-group">
                      <label>Foto setelah pengerjaan</label>

                      {completionPhotoUploaded ? (
                        <p className="detail-action-info">
                          <CheckCircle2 size={17} />
                          Foto penyelesaian sudah diunggah.
                        </p>
                      ) : (
                        <>
                          <label
                            htmlFor="completionPhoto"
                            className="detail-action-button"
                          >
                            <Upload size={17} />
                            Pilih Foto Penyelesaian
                          </label>

                          <input
                            id="completionPhoto"
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={isSaving}
                            onChange={(event) =>
                              handleSelectPhoto(
                                event.target.files?.[0],
                                'COMPLETION',
                              )
                            }
                          />

                          {completionPreview && (
                            <img
                              className="detail-report-photo"
                              src={completionPreview}
                              alt="Preview foto penyelesaian"
                            />
                          )}

                          {completionPhoto && (
                            <p className="detail-action-info">
                              File dipilih: {completionPhoto.name}
                            </p>
                          )}

                          <button
                            type="button"
                            className="detail-action-button detail-action-primary"
                            disabled={
                              isSaving ||
                              !completionPhoto ||
                              completionDescription.trim().length < 10
                            }
                            onClick={() => handleUploadPhoto('COMPLETION')}
                          >
                            <Upload size={17} />
                            Simpan Foto dan Catatan
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      className="detail-action-button detail-action-primary"
                      disabled={isSaving || !completionPhotoUploaded}
                      onClick={() => handleUpdateStatus('SELESAI')}
                    >
                      <CheckCircle2 size={17} />
                      Tandai Selesai
                    </button>

                    {!completionPhotoUploaded && (
                      <p className="detail-action-info">
                        Foto dan catatan penyelesaian harus disimpan terlebih
                        dahulu sebelum laporan dapat diselesaikan.
                      </p>
                    )}

                    <div className="detail-form-group">
                      <label htmlFor="cancellationReason">
                        Alasan pembatalan pengerjaan
                      </label>

                      <textarea
                        id="cancellationReason"
                        value={cancellationReason}
                        onChange={(event) =>
                          setCancellationReason(event.target.value)
                        }
                        placeholder="Jelaskan kendala yang menyebabkan pengerjaan tidak dapat dilanjutkan..."
                        rows={3}
                        minLength={10}
                        maxLength={2000}
                        disabled={isSaving}
                      />

                      <small>
                        {cancellationReason.trim().length}/2000 karakter.
                        Minimal 10 karakter.
                      </small>

                      <button
                        type="button"
                        className="detail-action-button detail-action-danger"
                        disabled={
                          isSaving ||
                          cancellationReason.trim().length < 10
                        }
                        onClick={() => handleUpdateStatus('DITUGASKAN')}
                      >
                        <XCircle size={17} />
                        Batalkan Pengerjaan
                      </button>
                    </div>
                  </div>
                )}

                {status === 'SELESAI' && (
                  <p className="detail-action-info">
                    <CheckCircle2 size={17} />
                    Laporan ini sudah selesai ditangani.
                  </p>
                )}

                {status !== 'DITUGASKAN' &&
                  status !== 'DITANGANI' &&
                  status !== 'SELESAI' && (
                    <p className="detail-action-info">
                      Belum ada tindakan penanganan yang tersedia untuk status
                      laporan ini.
                    </p>
                  )}
              </section>
            )}

            {/* ==================== TIMELINE ==================== */}

            <section className="detail-timeline-card">
              <div className="detail-section-heading">
                <div>
                  <h2>Timeline Laporan</h2>
                  <p>Tahapan laporan berdasarkan status terkini.</p>
                </div>

                <span className="detail-timeline-count">
                  {isRejected
                    ? 'Ditolak'
                    : `${currentStep >= 0 ? currentStep + 1 : 1} / ${progressSteps.length}`}
                </span>
              </div>

              <div className="detail-timeline">
                {progressSteps.map((step, index) => {
                  const isCompleted =
                    currentStep >= 0 && index < currentStep

                  const isCurrent = index === currentStep

                  return (
                    <div
                      className={`detail-timeline-item ${
                        isCompleted ? 'completed' : ''
                      } ${isCurrent ? 'current' : ''}`}
                      key={step.status}
                    >
                      <div className="detail-timeline-marker">
                        {isCompleted ? (
                          <CheckCircle2 size={19} />
                        ) : (
                          step.icon
                        )}
                      </div>

                      <div className="detail-timeline-content">
                        <div className="detail-timeline-title">
                          <h3>{step.title}</h3>

                          {isCurrent && (
                            <span className="detail-current-label">
                              Status sekarang
                            </span>
                          )}
                        </div>

                        <p>{step.description}</p>

                        {index === 0 && (
                          <small>
                            Dilaporkan pada {formatDate(report.created_at)}
                          </small>
                        )}

                        {!isCompleted && !isCurrent && (
                          <small>Menunggu tahapan sebelumnya</small>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <button
              type="button"
              className="detail-refresh-button"
              onClick={fetchReport}
              disabled={isLoading || isSaving}
            >
              <RefreshCw size={16} />
              Muat Ulang Detail
            </button>
          </div>
        </div>

        <footer className="detail-footer">
          <Leaf size={16} />
          <span>Bersama membangun lingkungan yang lebih baik.</span>
        </footer>
      </div>

      {dialog}
    </main>
  )
}

export default DetailLaporan
