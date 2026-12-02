
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'

import { Link, useNavigate } from 'react-router-dom'

import {
  getCurrentUser,
  clearSession,
  updateMyProfile,
  uploadMyAvatar,
  changeMyPassword,
  type AuthUser,
} from '../../services/auth'

import {
  ArrowLeft,
  Leaf,
  LayoutDashboard,
  History,
  PlusCircle,
  UserRound,
  LogOut,
  Mail,
  ShieldCheck,
  Pencil,
  Save,
  X,
  Camera,
  KeyRound,
  LockKeyhole,
  Phone,
  Home,
  MapPin,
  CalendarDays,
} from 'lucide-react'

import './ProfilWarga.css'

function formatProfileDate(value?: string | null) {
  if (!value) return 'Belum diisi'

  const dateOnly = value.slice(0, 10)
  const [year, month, day] = dateOnly.split('-')

  return `${day}/${month}/${year}`
}

function ProfilWarga() {
  const navigate = useNavigate()
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const [user, setUser] = useState<AuthUser | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isEditing, setIsEditing] = useState(false)

  const [form, setForm] = useState({
    name: '',
    email: '',
  })

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  // ==================== AMBIL DATA PENGGUNA ====================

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
          navigate('/', { replace: true })
          return
        }

        setUser(currentUser)

        setForm({
          name: currentUser.name,
          email: currentUser.email,
        })
      } catch (error) {
        if (!isMounted) return

        const message =
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data profil.'

        setErrorMessage(message)

        if (
          message.toLowerCase().includes('token') ||
          message.toLowerCase().includes('sesi')
        ) {
          clearSession()
          navigate('/login', { replace: true })
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    void fetchUser()

    return () => {
      isMounted = false
    }
  }, [navigate])

  // ==================== LOGOUT ====================

  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  // ==================== EDIT PROFIL ====================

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

    if (name.length < 2) {
      setErrorMessage('Nama minimal 2 karakter.')
      return
    }

    if (name.length > 100) {
      setErrorMessage('Nama maksimal 100 karakter.')
      return
    }

    if (!emailPattern.test(email)) {
      setErrorMessage('Format email belum benar.')
      return
    }

    if (!user) {
      setErrorMessage('Data pengguna tidak ditemukan.')
      return
    }

    setIsSaving(true)

    try {
      const updatedUser = await updateMyProfile({
        name,
        email,
      })

      // Gabungkan data agar informasi profil lainnya tidak hilang.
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
      setSuccessMessage('Profil berhasil diperbarui dan disimpan.')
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

  // ==================== FOTO PROFIL ====================

  const handleAvatarChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]

    // Reset input agar file yang sama bisa dipilih kembali.
    event.target.value = ''

    if (!file) return

    setErrorMessage('')
    setSuccessMessage('')

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setErrorMessage('Foto profil harus berformat JPG atau PNG.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Ukuran foto profil maksimal 5 MB.')
      return
    }

    setIsUploadingAvatar(true)

    try {
      const updatedUser = await uploadMyAvatar(file)

      // Pertahankan data profil saat avatar diganti.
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

  // ==================== UBAH PASSWORD ====================

  const handlePasswordSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setErrorMessage('')
    setSuccessMessage('')

    if (!passwordForm.currentPassword) {
      setErrorMessage('Password lama wajib diisi.')
      return
    }

    if (passwordForm.newPassword.length < 8) {
      setErrorMessage('Password baru minimal 8 karakter.')
      return
    }

    if (
      passwordForm.newPassword !==
      passwordForm.confirmPassword
    ) {
      setErrorMessage('Konfirmasi password baru tidak sama.')
      return
    }

    if (
      passwordForm.currentPassword ===
      passwordForm.newPassword
    ) {
      setErrorMessage(
        'Password baru harus berbeda dari password lama.',
      )
      return
    }

    setIsChangingPassword(true)

    try {
      await changeMyPassword({
        current_password: passwordForm.currentPassword,
        new_password: passwordForm.newPassword,
      })

      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })

      setSuccessMessage('Password berhasil diperbarui.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengubah password.',
      )
    } finally {
      setIsChangingPassword(false)
    }
  }

  // ==================== INISIAL PENGGUNA ====================

  const initials = user?.name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('')

  // ==================== TAMPILAN ====================

  return (
    <div className="profile-page">
      {/* SIDEBAR */}
      <aside className="profile-sidebar">
        <Link
          to="/warga/dashboard"
          className="profile-brand"
        >
          <span className="profile-brand-icon">
            <Leaf size={22} />
          </span>
          CivicMind
        </Link>

        <p className="profile-menu-label">
          MENU UTAMA
        </p>

        <nav className="profile-navigation">
          <Link to="/warga/dashboard">
            <LayoutDashboard size={19} />
            Dashboard
          </Link>

          <Link to="/warga/laporan/buat">
            <PlusCircle size={19} />
            Buat Laporan
          </Link>

          <Link to="/warga/riwayat">
            <History size={19} />
            Riwayat Laporan
          </Link>

          <Link
            to="/warga/profil"
            className="active"
          >
            <UserRound size={19} />
            Profil Saya
          </Link>
        </nav>

        <button
          type="button"
          className="profile-logout"
          onClick={handleLogout}
        >
          <LogOut size={18} />
          Keluar
        </button>
      </aside>

      {/* KONTEN UTAMA */}
      <main className="profile-main">
        <header className="profile-topbar">
          <Link
            to="/warga/dashboard"
            className="profile-back"
          >
            <ArrowLeft size={17} />
            Kembali ke Dashboard
          </Link>
        </header>

        <section className="profile-content">
          <div className="profile-heading">
            <span>AKUN SAYA</span>
            <h1>Profil Pengguna</h1>
            <p>
              Lihat dan kelola informasi akun CivicMind.
            </p>
          </div>

          {errorMessage && (
            <div
              className="profile-error"
              role="alert"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              className="profile-success"
              role="status"
            >
              {successMessage}
            </div>
          )}

          {/* ================= INFORMASI PROFIL ================= */}

          <section className="profile-card">
            <div className="profile-card-heading">
              <h2>Informasi Profil</h2>
              <ShieldCheck size={21} />
            </div>

            {isLoading ? (
              <p className="profile-loading">
                Memuat informasi profil...
              </p>
            ) : user ? (
              <>
                {/* FOTO DAN IDENTITAS PENGGUNA */}
                <div className="profile-identity">
                  <div className="profile-avatar">
                    {user.avatar_url ? (
                      <img
                        src={user.avatar_url}
                        alt={`Foto profil ${user.name}`}
                      />
                    ) : (
                      initials || '?'
                    )}
                  </div>

                  <div className="profile-identity-info">
                    <h3>{user.name}</h3>

                    <span>Warga CivicMind</span>

                    <button
                      type="button"
                      className="profile-avatar-button"
                      onClick={() =>
                        avatarInputRef.current?.click()
                      }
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
                      onChange={handleAvatarChange}
                      hidden
                    />

                    <small>
                      JPG atau PNG, maksimal 5 MB.
                    </small>
                  </div>
                </div>

                <div className="profile-divider" />

                {/* FORM EDIT PROFIL */}
                {isEditing ? (
                  <div className="profile-edit-form">
                    <div className="profile-form-field">
                      <label htmlFor="profile-name">
                        Nama Lengkap
                      </label>

                      <input
                        id="profile-name"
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

                    <div className="profile-form-field">
                      <label htmlFor="profile-email">
                        Alamat Email
                      </label>

                      <input
                        id="profile-email"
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

                    <div className="profile-edit-actions">
                      <button
                        type="button"
                        className="profile-save-button"
                        onClick={() => void handleSave()}
                        disabled={isSaving}
                      >
                        <Save size={16} />

                        {isSaving
                          ? 'Menyimpan...'
                          : 'Simpan'}
                      </button>

                      <button
                        type="button"
                        className="profile-cancel-button"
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
                    {/* DETAIL LENGKAP AKUN */}
                    <div className="profile-detail">
                      <span>Nama Lengkap</span>
                      <strong>
                        <UserRound size={16} />
                        {user.name}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Alamat Email</span>
                      <strong>
                        <Mail size={16} />
                        {user.email}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Nomor Handphone</span>
                      <strong>
                        <Phone size={16} />
                        {user.phone_number || 'Belum diisi'}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Alamat Lengkap</span>
                      <strong>
                        <Home size={16} />
                        {user.address || 'Belum diisi'}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Tempat Lahir</span>
                      <strong>
                        <MapPin size={16} />
                        {user.place_of_birth || 'Belum diisi'}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Tanggal Lahir</span>
                      <strong>
                        <CalendarDays size={16} />
                        {formatProfileDate(user.date_of_birth)}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Jenis Akun</span>
                      <strong>
                        <ShieldCheck size={16} />
                        Warga
                      </strong>
                    </div>

                    <button
                      type="button"
                      className="profile-edit-button"
                      onClick={handleEdit}
                    >
                      <Pencil size={16} />
                      Edit Profil
                    </button>
                  </>
                )}

                <div className="profile-info-note">
                  <ShieldCheck size={17} />
                  Data profil ditampilkan berdasarkan akun
                  yang sedang login.
                </div>
              </>
            ) : (
              <p className="profile-loading">
                Data profil tidak tersedia.
              </p>
            )}
          </section>

          {/* ================= KEAMANAN AKUN ================= */}

          <section className="profile-card profile-password-card">
            <div className="profile-card-heading">
              <div>
                <h2>Keamanan Akun</h2>
                <p>
                  Ubah password untuk menjaga keamanan akun.
                </p>
              </div>

              <LockKeyhole size={21} />
            </div>

            <form
              className="profile-edit-form"
              onSubmit={handlePasswordSubmit}
            >
              <div className="profile-form-field">
                <label htmlFor="current-password">
                  Password Lama
                </label>

                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  disabled={isChangingPassword}
                  onChange={event =>
                    setPasswordForm(previous => ({
                      ...previous,
                      currentPassword: event.target.value,
                    }))
                  }
                  placeholder="Masukkan password lama"
                  required
                />
              </div>

              <div className="profile-form-field">
                <label htmlFor="new-password">
                  Password Baru
                </label>

                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={passwordForm.newPassword}
                  disabled={isChangingPassword}
                  onChange={event =>
                    setPasswordForm(previous => ({
                      ...previous,
                      newPassword: event.target.value,
                    }))
                  }
                  placeholder="Minimal 8 karakter"
                  required
                />
              </div>

              <div className="profile-form-field">
                <label htmlFor="confirm-password">
                  Konfirmasi Password Baru
                </label>

                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={passwordForm.confirmPassword}
                  disabled={isChangingPassword}
                  onChange={event =>
                    setPasswordForm(previous => ({
                      ...previous,
                      confirmPassword: event.target.value,
                    }))
                  }
                  placeholder="Ulangi password baru"
                  required
                />
              </div>

              <div className="profile-edit-actions">
                <button
                  type="submit"
                  className="profile-save-button"
                  disabled={isChangingPassword}
                >
                  <KeyRound size={16} />

                  {isChangingPassword
                    ? 'Memperbarui...'
                    : 'Ubah Password'}
                </button>
              </div>

              <div className="profile-info-note">
                <ShieldCheck size={17} />
                Password lama harus benar sebelum
                password baru disimpan.
              </div>
            </form>
          </section>
        </section>
      </main>
    </div>
  )
}

export default ProfilWarga