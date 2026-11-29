
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getCurrentUser,
  clearSession,
  updateMyProfile,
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
} from 'lucide-react'

import './ProfilWarga.css'

function ProfilWarga() {
  const navigate = useNavigate()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isEditing, setIsEditing] = useState(false)

  const [form, setForm] = useState({
    name: '',
    email: '',
  })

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
        if (isMounted) setIsLoading(false)
      }
    }

    void fetchUser()

    return () => {
      isMounted = false
    }
  }, [navigate])

  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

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

      setUser(updatedUser)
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

  const initials = user?.name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  return (
    <div className="profile-page">
      <aside className="profile-sidebar">
        <Link to="/warga/dashboard" className="profile-brand">
          <span className="profile-brand-icon">
            <Leaf size={22} />
          </span>
          CivicMind
        </Link>

        <p className="profile-menu-label">MENU UTAMA</p>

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

          <Link to="/warga/profil" className="active">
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

      <main className="profile-main">
        <header className="profile-topbar">
          <Link to="/warga/dashboard" className="profile-back">
            <ArrowLeft size={17} />
            Kembali ke Dashboard
          </Link>
        </header>

        <section className="profile-content">
          <div className="profile-heading">
            <span>AKUN SAYA</span>
            <h1>Profil Pengguna</h1>
            <p>Lihat dan kelola informasi akun CivicMind.</p>
          </div>

          {errorMessage && (
            <div className="profile-error" role="alert">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="profile-success" role="status">
              {successMessage}
            </div>
          )}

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
                <div className="profile-identity">
                  <div className="profile-avatar">
                    {initials || '?'}
                  </div>

                  <div>
                    <h3>{user.name}</h3>
                    <span>Warga CivicMind</span>
                  </div>
                </div>

                <div className="profile-divider" />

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
                        onChange={(event) =>
                          setForm((previous) => ({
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
                        onChange={(event) =>
                          setForm((previous) => ({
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
                        {isSaving ? 'Menyimpan...' : 'Simpan'}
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
                    <div className="profile-detail">
                      <span>Nama Lengkap</span>
                      <strong>{user.name}</strong>
                    </div>

                    <div className="profile-detail">
                      <span>Alamat Email</span>
                      <strong>
                        <Mail size={16} />
                        {user.email}
                      </strong>
                    </div>

                    <div className="profile-detail">
                      <span>Jenis Akun</span>
                      <strong>Warga</strong>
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
                  Data profil ditampilkan berdasarkan akun yang sedang login.
                </div>
              </>
            ) : (
              <p className="profile-loading">
                Data profil tidak tersedia.
              </p>
            )}
          </section>
        </section>
      </main>
    </div>
  )
}

export default ProfilWarga
