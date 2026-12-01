
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ImagePlus,
  Camera,
  MapPin,
  Send,
  X,
  Leaf,
  House,
  PlusCircle,
  ClipboardList,
  Map,
  UserRound,
  FolderOpen,
} from 'lucide-react'

import {
  createReport,
  getCategories,
  type Category,
} from '../../services/report'

import LocationPicker from './LocationPicker'
import { useConfirmDialog } from '../../components/ConfirmDialog'
import './BuatLaporan.css'

function BuatLaporan() {
  const navigate = useNavigate()
  const { confirm, dialog } = useConfirmDialog()

  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [form, setForm] = useState({
    title: '',
    category: '',
    location: '',
    description: '',
  })

  const [coordinates, setCoordinates] = useState<{
    latitude: number
    longitude: number
  } | null>(null)

  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<
    'error' | 'success' | 'info'
  >('info')

  const galleryInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const cameraStreamRef = useRef<MediaStream | null>(null)

  const [cameraOpen, setCameraOpen] = useState(false)

  const showMessage = (
    text: string,
    type: 'error' | 'success' | 'info' = 'info',
  ) => {
    setMessage(text)
    setMessageType(type)
  }

  const clearMessage = () => {
    setMessage('')
    setMessageType('info')
  }

  // ==================== KATEGORI ====================

  useEffect(() => {
    let isMounted = true

    const fetchCategories = async () => {
      try {
        const data = await getCategories()

        if (isMounted) {
          setCategories(data)
        }
      } catch (error) {
        if (isMounted) {
          showMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil data kategori.',
            'error',
          )
        }
      } finally {
        if (isMounted) {
          setCategoriesLoading(false)
        }
      }
    }

    void fetchCategories()

    return () => {
      isMounted = false
    }
  }, [])

  // ==================== BERSIHKAN PREVIEW ====================

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  // ==================== STREAM KAMERA ====================

  useEffect(() => {
    if (!cameraOpen) return

    const video = videoRef.current
    const stream = cameraStreamRef.current

    if (!video || !stream) return

    video.srcObject = stream

    void video.play().catch(() => {
      showMessage(
        'Kamera gagal ditampilkan. Coba tutup dan buka kamera kembali.',
        'error',
      )
    })
  }, [cameraOpen])

  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks().forEach(track => {
        track.stop()
      })

      cameraStreamRef.current = null
    }
  }, [])

  // ==================== INPUT FORM ====================

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))

    clearMessage()
  }

  const handleCategoryChange = (categoryId: string) => {
    setForm(previous => ({
      ...previous,
      category: categoryId,
    }))

    clearMessage()
  }

  // ==================== PILIH FOTO ====================

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return

    event.target.value = ''

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      showMessage('Format foto harus JPG atau PNG.', 'error')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      showMessage('Ukuran foto maksimal 5 MB.', 'error')
      return
    }

    clearMessage()
    setPhoto(file)
    setPreview(URL.createObjectURL(file))
  }

  // ==================== BUKA KAMERA ====================

  const openCamera = async () => {
    clearMessage()

    if (!navigator.mediaDevices?.getUserMedia) {
      showMessage(
        'Browser tidak mendukung akses kamera. Gunakan browser modern dan HTTPS atau localhost.',
        'error',
      )
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })

      cameraStreamRef.current = stream
      setCameraOpen(true)
    } catch (error) {
      const cameraError = error as DOMException

      if (cameraError.name === 'NotAllowedError') {
        showMessage(
          'Izin kamera ditolak. Izinkan akses kamera melalui pengaturan browser.',
          'error',
        )
      } else if (cameraError.name === 'NotFoundError') {
        showMessage(
          'Kamera tidak ditemukan. Pastikan perangkat kamera tersedia.',
          'error',
        )
      } else if (cameraError.name === 'NotReadableError') {
        showMessage(
          'Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.',
          'error',
        )
      } else {
        showMessage(
          'Tidak dapat membuka kamera. Periksa izin kamera perangkat.',
          'error',
        )
      }
    }
  }

  // ==================== TUTUP KAMERA ====================

  const closeCamera = () => {
    cameraStreamRef.current?.getTracks().forEach(track => {
      track.stop()
    })

    cameraStreamRef.current = null

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setCameraOpen(false)
  }

  // ==================== AMBIL FOTO ====================

  const capturePhoto = () => {
    const video = videoRef.current

    if (
      !video ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      showMessage(
        'Kamera belum siap. Tunggu beberapa saat lalu coba lagi.',
        'error',
      )
      return
    }

    const canvas = document.createElement('canvas')

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    const context = canvas.getContext('2d')

    if (!context) {
      showMessage('Gagal mengambil gambar dari kamera.', 'error')
      return
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height,
    )

    canvas.toBlob(
      blob => {
        if (!blob) {
          showMessage('Gagal memproses foto kamera.', 'error')
          return
        }

        const capturedFile = new File(
          [blob],
          `civicmind-${Date.now()}.jpg`,
          { type: 'image/jpeg' },
        )

        if (capturedFile.size > 5 * 1024 * 1024) {
          showMessage(
            'Ukuran hasil foto melebihi 5 MB. Coba ambil foto kembali.',
            'error',
          )
          return
        }

        setPhoto(capturedFile)
        setPreview(URL.createObjectURL(capturedFile))
        clearMessage()
        closeCamera()
      },
      'image/jpeg',
      0.85,
    )
  }

  // ==================== HAPUS FOTO ====================

  const removePhoto = () => {
    setPhoto(null)
    setPreview('')

    if (galleryInputRef.current) {
      galleryInputRef.current.value = ''
    }

    clearMessage()
  }

  // ==================== KIRIM LAPORAN ====================

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isSubmitting) return

    if (
      !form.title.trim() ||
      !form.category ||
      !form.location.trim() ||
      !form.description.trim()
    ) {
      showMessage('Semua kolom wajib diisi.', 'error')
      return
    }

    if (!photo) {
      showMessage('Foto bukti laporan wajib diunggah.', 'error')
      return
    }

    if (form.title.trim().length < 3) {
      showMessage('Judul laporan minimal 3 karakter.', 'error')
      return
    }

    if (form.description.trim().length < 10) {
      showMessage('Deskripsi laporan minimal 10 karakter.', 'error')
      return
    }

    if (form.location.trim().length < 3) {
      showMessage('Lokasi minimal 3 karakter.', 'error')
      return
    }

    if (!coordinates) {
      showMessage(
        'Pilih titik lokasi kejadian melalui peta atau GPS.',
        'error',
      )
      return
    }

    const accepted = await confirm({
      title: 'Kirim laporan sekarang?',
      description:
        'Pastikan judul, kategori, deskripsi, foto bukti, alamat, dan titik lokasi sudah benar. Setelah dikirim, laporan akan masuk ke antrean pemeriksaan admin.',
      confirmText: 'Ya, kirim laporan',
      tone: 'success',
    })

    if (!accepted) return

    setIsSubmitting(true)
    showMessage('Sedang mengirim laporan...', 'info')

    try {
      const result = await createReport({
        category_id: Number(form.category),
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        photo,
      })

      // Modal sukses menggunakan desain CivicMind.
      // Tidak menggunakan window.alert().
      await confirm({
        title: 'Laporan berhasil dikirim!',
        description:
          `Laporanmu berhasil disimpan dengan ID #${result.id}. ` +
          'Laporan akan menunggu pemeriksaan admin. Tekan tombol di bawah untuk kembali ke Dashboard.',
        confirmText: 'Kembali ke Dashboard',
        tone: 'success',
        showCancel: false,
      })

      navigate('/warga/dashboard', {
        replace: true,
      })
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengirim laporan. Silakan coba lagi.',
        'error',
      )

      setIsSubmitting(false)
    }
  }

  return (
    <main className="create-report-page">
      <div className="create-report-app">
        <header className="create-report-header">
          <Link
            to="/warga/dashboard"
            className="create-report-brand"
          >
            <Leaf size={22} />
            <strong>CivicMind</strong>
          </Link>

          <Link
            to="/warga/dashboard"
            className="create-report-back"
          >
            <ArrowLeft size={17} />
            Kembali
          </Link>
        </header>

        <section className="create-report-banner">
          <div>
            <span>LAYANAN WARGA</span>
            <h1>Buat Laporan</h1>
            <p>Sampaikan masalah di sekitarmu dengan mudah.</p>
          </div>

          <div className="create-report-banner-icon">
            <Send size={25} />
          </div>
        </section>

        <form
          className="create-report-form"
          onSubmit={handleSubmit}
        >
          <div className="report-field">
            <label htmlFor="title">Judul laporan</label>

            <input
              id="title"
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="Contoh: Tumpukan sampah di saluran air"
              maxLength={150}
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="report-field">
            <label htmlFor="description">Deskripsi</label>

            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Jelaskan masalah yang kamu temukan..."
              rows={3}
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="report-field">
            <label>Kategori</label>

            {categoriesLoading ? (
              <span>Memuat kategori...</span>
            ) : categories.length > 0 ? (
              <div className="report-category-list">
                {categories.map(category => (
                  <button
                    key={category.id}
                    type="button"
                    className={`report-category-chip ${
                      form.category === category.id ? 'active' : ''
                    }`}
                    aria-pressed={form.category === category.id}
                    onClick={() =>
                      handleCategoryChange(category.id)
                    }
                    disabled={isSubmitting}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            ) : (
              <span>
                Kategori tidak tersedia. Silakan coba lagi.
              </span>
            )}
          </div>

          <div className="report-field">
            <label>Foto bukti laporan</label>

            <div className="report-upload-area">
              <ImagePlus size={25} />

              <strong>
                {photo
                  ? 'Foto berhasil dipilih'
                  : 'Tambahkan foto laporan'}
              </strong>

              <span>JPG atau PNG, maksimal 5 MB</span>

              <div className="report-photo-actions">
                <button
                  type="button"
                  className="report-camera-button"
                  onClick={() => void openCamera()}
                  disabled={isSubmitting}
                >
                  <Camera size={17} />
                  Buka Kamera
                </button>

                <button
                  type="button"
                  className="report-gallery-button"
                  onClick={() => galleryInputRef.current?.click()}
                  disabled={isSubmitting}
                >
                  <FolderOpen size={17} />
                  Pilih dari Perangkat
                </button>
              </div>

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handlePhotoChange}
                hidden
              />
            </div>

            <span className="report-location-note">
              Foto bukti wajib disertakan dan akan disimpan dengan aman.
            </span>

            {preview && photo && (
              <div className="report-photo-preview">
                <img
                  src={preview}
                  alt="Pratinjau foto laporan"
                />

                <span className="report-photo-info">
                  <strong>{photo.name}</strong>
                  <small>
                    {(photo.size / 1024 / 1024).toFixed(2)} MB
                  </small>
                </span>

                <button
                  type="button"
                  onClick={removePhoto}
                  aria-label="Hapus foto"
                  disabled={isSubmitting}
                >
                  <X size={17} />
                </button>
              </div>
            )}
          </div>

          <div className="report-field">
            <label htmlFor="location">
              Alamat / keterangan lokasi
            </label>

            <div className="report-input-icon">
              <MapPin size={18} />

              <input
                id="location"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="Contoh: Jalan Melati, dekat balai warga"
                required
                disabled={isSubmitting}
              />
            </div>

            <span className="report-location-note">
              Tuliskan alamat atau petunjuk lokasi kejadian.
            </span>
          </div>

          <div className="report-field">
            <label>Titik lokasi kejadian</label>

            <LocationPicker
              latitude={coordinates?.latitude ?? null}
              longitude={coordinates?.longitude ?? null}
              onChange={(latitude, longitude) => {
                setCoordinates({ latitude, longitude })
                clearMessage()
              }}
            />
          </div>

          {message && (
            <div
              className={`report-form-message report-message-${messageType}`}
              role={messageType === 'error' ? 'alert' : 'status'}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            className="report-submit-button"
            disabled={
              isSubmitting ||
              categoriesLoading ||
              categories.length === 0
            }
          >
            <Send size={17} />

            {isSubmitting
              ? 'Mengirim Laporan...'
              : 'Kirim Laporan'}
          </button>
        </form>

        {/* MODAL KAMERA */}
        {cameraOpen && (
          <div
            className="report-camera-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-camera-title"
          >
            <div className="report-camera-modal">
              <div className="report-camera-header">
                <div>
                  <h2 id="report-camera-title">
                    Ambil Foto Laporan
                  </h2>
                  <p>
                    Pastikan objek laporan terlihat jelas.
                  </p>
                </div>

                <button
                  type="button"
                  className="report-camera-close"
                  onClick={closeCamera}
                  aria-label="Tutup kamera"
                >
                  <X size={22} />
                </button>
              </div>

              <div className="report-camera-video-shell">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="report-camera-video"
                />
              </div>

              <div className="report-camera-footer">
                <button
                  type="button"
                  className="report-camera-cancel"
                  onClick={closeCamera}
                >
                  Batal
                </button>

                <button
                  type="button"
                  className="report-camera-capture"
                  onClick={capturePhoto}
                >
                  <Camera size={19} />
                  Ambil Foto
                </button>
              </div>
            </div>
          </div>
        )}

        <nav
          className="report-bottom-nav"
          aria-label="Navigasi warga"
        >
          <Link to="/warga/dashboard">
            <House size={19} />
            <span>Beranda</span>
          </Link>

          <Link
            to="/warga/laporan/buat"
            className="active"
            aria-current="page"
          >
            <PlusCircle size={19} />
            <span>Lapor</span>
          </Link>

          <Link to="/warga/riwayat">
            <ClipboardList size={19} />
            <span>Lacak</span>
          </Link>

          <span className="coming-soon" aria-disabled="true">
            <Map size={19} />
            <span>Peta</span>
          </span>

          <Link to="/warga/profil">
            <UserRound size={19} />
            <span>Akun</span>
          </Link>
        </nav>
      </div>

      {dialog}
    </main>
  )
}

export default BuatLaporan
