
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'

import {
  getCurrentUser,
  clearSession,
  updateMyProfile,
  uploadMyAvatar,
  type AuthUser,
} from '../../services/auth'

import {
  UserRound,
  Mail,
  Phone,
  Home,
  MapPin,
  CalendarDays,
  ShieldCheck,
  Camera,
  Pencil,
  Save,
  X,
  LockKeyhole,
} from 'lucide-react'

import PetugasLayout from './PetugasLayout'
import './ProfilPetugas.css'

function formatBirthDate(value?: string | null) {
  if (!value) return 'Belum diisi'

  const [year, month, day] = value.slice(0, 10).split('-')

  return `${day}/${month}/${year}`
}

export default function ProfilPetugas() {
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const [user, setUser] = useState<AuthUser | null>(null)

  const [form, setForm] = useState({
    name: '',
    email: '',
  })

  const [isLoading, setIsLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // =====================================================
  // AMBIL DATA PROFIL PETUGAS
  // =====================================================

  useEffect(() => {
    let active = true

    const loadProfile = async () => {
      try {
        const currentUser = await getCurrentUser()

        if (!active) return

        if (!currentUser || currentUser.role !== 'petugas') {
          clearSession()
          window.location.replace('/login')
          return
        }

        setUser(currentUser)

        setForm({
          name: currentUser.name,
          email: currentUser.email,
        })
      } catch (error) {
        if (!active) return

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data profil.',
        )
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [])

  // =====================================================
  // EDIT PROFIL
  // =====================================================

  const handleEdit = () => {
    if (!user) return

    setForm({
      name: user.name,
      email: user.email,
    })

    setErrorMessage('')
    setSuccessMessage('')
    setIsEditing(true)
  }

  const handleCancel = () => {
    if (!user || isSaving) return

    setForm({
      name: user.name,
      email: user.email,
    })

    setErrorMessage('')
    setIsEditing(false)
  }

  const handleSave = async () => {
    setErrorMessage('')
    setSuccessMessage('')

    const name = form.name.trim()
    const email = form.email.trim().toLowerCase()

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (name.length < 2 || name.length > 100) {
      setErrorMessage('Nama harus terdiri dari 2 sampai 100 karakter.')
      return
    }

    if (!emailPattern.test(email)) {
      setErrorMessage('Format email belum benar.')
      return
    }

    if (!user) {
      setErrorMessage('Data petugas tidak ditemukan.')
      return
    }

    setIsSaving(true)

    try {
      const updatedUser = await updateMyProfile({
        name,
        email,
      })

      setUser(previous =>
        previous
          ? { ...previous, ...updatedUser }
          : updatedUser
      )

      setForm({
        name: updatedUser.name,
        email: updatedUser.email,
      })

      setIsEditing(false)
      setSuccessMessage('Profil berhasil diperbarui.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menyimpan perubahan profil.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  // =====================================================
  // GANTI FOTO PROFIL
  // =====================================================

  const handleAvatarChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    setErrorMessage('')
    setSuccessMessage('')

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setErrorMessage('Foto harus berformat JPG atau PNG.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Ukuran foto maksimal 5 MB.')
      return
    }

    setIsUploadingAvatar(true)

    try {
      const updatedUser = await uploadMyAvatar(file)

      setUser(previous =>
        previous
          ? { ...previous, ...updatedUser }
          : updatedUser
      )

      setSuccessMessage('Foto profil berhasil diperbarui.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengunggah foto profil.',
      )
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const initials = user?.name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('')

  return (
    <PetugasLayout
      title="Profil Saya"
      subtitle="Lihat dan kelola informasi pribadi akun petugas CivicMind."
    >
      {errorMessage && (
        <div
          className="petugas-message petugas-error"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          className="petugas-message petugas-success"
          role="status"
        >
          {successMessage}
        </div>
      )}

      <section className="petugas-profile-card">
        <div className="petugas-profile-card-heading">
          <div>
            <h2>Informasi Profil</h2>
            <p>Data pribadi akun petugas kamu.</p>
          </div>

          <ShieldCheck size={22} />
        </div>

        {isLoading ? (
          <div className="petugas-profile-loading">
            Memuat informasi profil...
          </div>
        ) : user ? (
          <>
            <div className="petugas-profile-identity">
              <div className="petugas-profile-avatar">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={`Foto profil ${user.name}`}
                  />
                ) : (
                  initials || '?'
                )}
              </div>

              <div className="petugas-profile-identity-info">
                <h3>{user.name}</h3>
                <span>Petugas Lapangan CivicMind</span>

                <button
                  type="button"
                  className="petugas-profile-photo-button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                >
                  <Camera size={15} />

                  {isUploadingAvatar
                    ? 'Mengunggah foto...'
                    : user.avatar_url
                      ? 'Ganti Foto Profil'
                      : 'Tambah Foto Profil'}
                </button>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  hidden
                  onChange={handleAvatarChange}
                />

                <small>JPG atau PNG, maksimal 5 MB.</small>
              </div>
            </div>

            <div className="petugas-profile-divider" />

            {isEditing ? (
              <div className="petugas-profile-form">
                <div className="petugas-profile-field">
                  <label htmlFor="petugas-profile-name">
                    Nama Lengkap
                  </label>

                  <input
                    id="petugas-profile-name"
                    type="text"
                    value={form.name}
                    maxLength={100}
                    disabled={isSaving}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Masukkan nama lengkap"
                  />
                </div>

                <div className="petugas-profile-field">
                  <label htmlFor="petugas-profile-email">
                    Alamat Email
                  </label>

                  <input
                    id="petugas-profile-email"
                    type="email"
                    value={form.email}
                    disabled={isSaving}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        email: event.target.value,
                      }))
                    }
                    placeholder="Masukkan alamat email"
                  />
                </div>

                <div className="petugas-profile-actions">
                  <button
                    type="button"
                    className="petugas-profile-save"
                    onClick={() => void handleSave()}
                    disabled={isSaving}
                  >
                    <Save size={16} />
                    {isSaving ? 'Menyimpan...' : 'Simpan'}
                  </button>

                  <button
                    type="button"
                    className="petugas-profile-cancel"
                    onClick={handleCancel}
                    disabled={isSaving}
                  >
                    <X size={16} />
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="petugas-profile-details">
                  <div className="petugas-profile-detail">
                    <span>Nama Lengkap</span>
                    <strong>
                      <UserRound size={16} />
                      {user.name}
                    </strong>
                  </div>

                  <div className="petugas-profile-detail">
                    <span>Alamat Email</span>
                    <strong>
                      <Mail size={16} />
                      {user.email}
                    </strong>
                  </div>

                  <div className="petugas-profile-detail">
                    <span>Nomor Handphone</span>
                    <strong>
                      <Phone size={16} />
                      {user.phone_number || 'Belum diisi'}
                    </strong>
                  </div>

                  <div className="petugas-profile-detail">
                    <span>Alamat Lengkap</span>
                    <strong>
                      <Home size={16} />
                      {user.address || 'Belum diisi'}
                    </strong>
                  </div>

                  <div className="petugas-profile-detail">
                    <span>Tempat Lahir</span>
                    <strong>
                      <MapPin size={16} />
                      {user.place_of_birth || 'Belum diisi'}
                    </strong>
                  </div>

                  <div className="petugas-profile-detail">
                    <span>Tanggal Lahir</span>
                    <strong>
                      <CalendarDays size={16} />
                      {formatBirthDate(user.date_of_birth)}
                    </strong>
                  </div>

                  <div className="petugas-profile-detail">
                    <span>Jenis Akun</span>
                    <strong>
                      <ShieldCheck size={16} />
                      Petugas
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="petugas-profile-edit"
                  onClick={handleEdit}
                >
                  <Pencil size={16} />
                  Edit Profil
                </button>
              </>
            )}

            <div className="petugas-profile-security-note">
              <LockKeyhole size={17} />
              <span>
                Pengaturan password petugas dikelola oleh administrator.
                Fitur ubah password tidak tersedia pada akun petugas.
              </span>
            </div>
          </>
        ) : (
          <div className="petugas-profile-loading">
            Data profil tidak tersedia.
          </div>
        )}
      </section>
    </PetugasLayout>
  )
}
