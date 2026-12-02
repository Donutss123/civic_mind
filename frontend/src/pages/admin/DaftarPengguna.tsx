
import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react'

import {
  Search,
  Users,
  UserRound,
  X,
  Eye,
  Phone,
  MapPin,
  CalendarDays,
  Mail,
  Home,
  User,
  Plus,
  Camera,
  CheckCircle2,
  LoaderCircle,
} from 'lucide-react'

import AdminLayout from './AdminLayout'

import {
  getAdminDirectoryUsers,
  createAdminPetugas,
  type AdminDirectoryUser,
} from '../../services/admin'

import './DaftarPenggunaDetails.css'

type FilterRole = 'semua' | 'warga' | 'petugas'

const initialForm = {
  name: '',
  email: '',
  phone_number: '',
  address: '',
  place_of_birth: '',
  date_of_birth: '',
  password: '',
  confirmPassword: '',
}

function getLocalDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatBirthDate(value: string | null) {
  if (!value) return 'Belum diisi'

  const dateOnly = value.slice(0, 10)
  const [year, month, day] = dateOnly.split('-')

  return `${day}/${month}/${year}`
}

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="admin-user-detail-item">
      <span className="admin-user-detail-icon">
        {icon}
      </span>

      <div>
        <small>{label}</small>
        <strong>{value || 'Belum diisi'}</strong>
      </div>
    </div>
  )
}

// =====================================================
// FOTO PROFIL PENGGUNA
// =====================================================

function UserAvatar({
  user,
  large = false,
}: {
  user: AdminDirectoryUser
  large?: boolean
}) {
  const [imageFailed, setImageFailed] = useState(false)

  const className = large
    ? 'admin-user-modal-avatar'
    : 'admin-user-photo-v2'

  return (
    <span className={className}>
      {user.avatar_url && !imageFailed ? (
        <img
          src={user.avatar_url}
          alt={`Foto profil ${user.name}`}
          onError={() => setImageFailed(true)}
        />
      ) : (
        user.name.charAt(0).toUpperCase()
      )}
    </span>
  )
}

// =====================================================
// HALAMAN DAFTAR PENGGUNA
// =====================================================

export default function DaftarPengguna() {
  const [users, setUsers] = useState<AdminDirectoryUser[]>([])

  const [filter, setFilter] = useState<FilterRole>('semua')
  const [search, setSearch] = useState('')

  const [selectedUser, setSelectedUser] =
    useState<AdminDirectoryUser | null>(null)

  const [showCreateForm, setShowCreateForm] = useState(false)

  const [form, setForm] = useState(initialForm)
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formError, setFormError] = useState('')

  // ==================== PREVIEW FOTO ====================

  useEffect(() => {
    if (!selectedPhoto) {
      setPhotoPreview('')
      return
    }

    const previewUrl = URL.createObjectURL(selectedPhoto)
    setPhotoPreview(previewUrl)

    return () => {
      URL.revokeObjectURL(previewUrl)
    }
  }, [selectedPhoto])

  // ==================== AMBIL DIREKTORI ====================

  const fetchUsers = async () => {
    setLoading(true)
    setError('')

    try {
      const data = await getAdminDirectoryUsers()
      setUsers(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil daftar pengguna.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchUsers()
  }, [])

  // ==================== FILTER PENGGUNA ====================

  const filtered = useMemo(
    () =>
      users.filter((user) => {
        const roleMatches =
          filter === 'semua' || user.role === filter

        const term = search.trim().toLowerCase()

        const searchMatches =
          !term ||
          user.name.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term) ||
          String(user.id).toLowerCase().includes(term) ||
          (user.phone_number || '').toLowerCase().includes(term)

        return roleMatches && searchMatches
      }),
    [users, filter, search]
  )

  // ==================== INPUT FORM ====================

  const handleFormChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))

    setFormError('')
  }

  const handlePhotoChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setFormError('Foto harus berformat JPG atau PNG.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Ukuran foto maksimal 5 MB.')
      return
    }

    setSelectedPhoto(file)
    setFormError('')
  }

  const closeCreateForm = () => {
    if (saving) return

    setShowCreateForm(false)
    setForm(initialForm)
    setSelectedPhoto(null)
    setPhotoPreview('')
    setFormError('')
  }

  // ==================== TAMBAH PETUGAS ====================

  const handleCreatePetugas = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')

    if (form.name.trim().length < 2) {
      setFormError('Nama lengkap minimal 2 karakter.')
      return
    }

    if (form.phone_number.trim().length < 8) {
      setFormError('Nomor handphone minimal 8 karakter.')
      return
    }

    if (form.address.trim().length < 5) {
      setFormError('Alamat lengkap wajib diisi.')
      return
    }

    if (form.place_of_birth.trim().length < 2) {
      setFormError('Tempat lahir wajib diisi.')
      return
    }

    if (!form.date_of_birth) {
      setFormError('Tanggal lahir wajib diisi.')
      return
    }

    if (form.date_of_birth > getLocalDateString()) {
      setFormError('Tanggal lahir tidak boleh di masa depan.')
      return
    }

    if (form.password.length < 8) {
      setFormError('Password minimal 8 karakter.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setFormError('Konfirmasi password tidak cocok.')
      return
    }

    if (!selectedPhoto) {
      setFormError('Foto profil petugas wajib dipilih.')
      return
    }

    setSaving(true)

    try {
      const newPetugas = await createAdminPetugas({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone_number: form.phone_number.trim(),
        address: form.address.trim(),
        place_of_birth: form.place_of_birth.trim(),
        date_of_birth: form.date_of_birth,
        password: form.password,
        photo: selectedPhoto,
      })

      setUsers(previous => [
        ...previous,
        newPetugas,
      ])

      setFilter('petugas')
      setSearch('')

      setSuccess(
        `Akun petugas ${newPetugas.name} berhasil dibuat.`
      )

      setShowCreateForm(false)
      setForm(initialForm)
      setSelectedPhoto(null)
      setPhotoPreview('')
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat akun petugas.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout
      title="Daftar Pengguna"
      subtitle="Lihat direktori, informasi lengkap, dan kelola akun warga serta petugas CivicMind."
    >
      <section className="admin-panel-v2">
        {/* TOOLBAR */}
        <div className="admin-users-top-v2">
          <div>
            <h2>Direktori Pengguna</h2>
            <p>
              Total {users.length} akun warga dan petugas.
            </p>
          </div>

          <button
            type="button"
            className="admin-add-petugas-button"
            onClick={() => {
              setShowCreateForm(true)
              setError('')
              setSuccess('')
            }}
          >
            <Plus size={17} />
            Tambah Petugas
          </button>
        </div>

        {success && (
          <div className="admin-success-v2" role="status">
            <CheckCircle2 size={17} />
            {success}
          </div>
        )}

        <div className="admin-toolbar-v2">
          <div className="admin-tabs-v2">
            <button
              type="button"
              className={`admin-tab-v2 ${
                filter === 'semua' ? 'active' : ''
              }`}
              onClick={() => setFilter('semua')}
            >
              Semua ({users.length})
            </button>

            <button
              type="button"
              className={`admin-tab-v2 ${
                filter === 'warga' ? 'active' : ''
              }`}
              onClick={() => setFilter('warga')}
            >
              Warga ({users.filter(u => u.role === 'warga').length})
            </button>

            <button
              type="button"
              className={`admin-tab-v2 ${
                filter === 'petugas' ? 'active' : ''
              }`}
              onClick={() => setFilter('petugas')}
            >
              Petugas ({users.filter(u => u.role === 'petugas').length})
            </button>
          </div>

          <div className="admin-user-search-wrap">
            <Search size={16} />

            <input
              className="admin-search-v2"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Cari nama, email, nomor HP, atau ID..."
              aria-label="Cari pengguna"
            />
          </div>
        </div>

        {error && (
          <div className="admin-error-v2" role="alert">
            {error}
          </div>
        )}

        {/* TABEL */}
        {loading ? (
          <div className="admin-empty-v2">
            Memuat daftar pengguna...
          </div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty-v2">
            <Users size={22} />
            <p>
              Tidak ada pengguna yang cocok dengan pencarian.
            </p>
          </div>
        ) : (
          <div className="admin-user-table-wrap-v2">
            <table className="admin-user-table-v2">
              <thead>
                <tr>
                  <th>Pengguna</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>ID</th>
                  <th>Detail</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map(user => (
                  <tr key={String(user.id)}>
                    <td>
                      <div className="admin-user-name-v2">
                        <UserAvatar user={user} />
                        {user.name}
                      </div>
                    </td>

                    <td>{user.email}</td>

                    <td>
                      <span
                        className={`admin-status-v2 ${
                          user.role === 'warga'
                            ? 'status-terverifikasi'
                            : 'status-ditugaskan'
                        }`}
                      >
                        {user.role === 'warga' ? 'Warga' : 'Petugas'}
                      </span>
                    </td>

                    <td>{user.id}</td>

                    <td>
                      <button
                        type="button"
                        className="admin-user-detail-button"
                        onClick={() => setSelectedUser(user)}
                      >
                        <Eye size={14} />
                        Lihat Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="admin-hint-v2">
          <UserRound
            size={13}
            style={{ verticalAlign: 'middle' }}
          />{' '}
          Password dan password hash tidak ditampilkan kepada admin.
        </p>
      </section>

      {/* MODAL DETAIL PENGGUNA */}
      {selectedUser && (
        <div
          className="admin-user-modal-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setSelectedUser(null)
            }
          }}
        >
          <section
            className="admin-user-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-user-detail-title"
          >
            <div className="admin-user-modal-heading">
              <div>
                <span className="admin-user-modal-eyebrow">
                  INFORMASI PENGGUNA
                </span>
                <h2 id="admin-user-detail-title">
                  Detail Pengguna
                </h2>
              </div>

              <button
                type="button"
                className="admin-user-modal-close"
                aria-label="Tutup detail"
                onClick={() => setSelectedUser(null)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="admin-user-modal-profile">
              <UserAvatar user={selectedUser} large />

              <div>
                <strong>{selectedUser.name}</strong>
                <span>
                  {selectedUser.role === 'warga' ? 'Warga' : 'Petugas'}
                </span>
              </div>
            </div>

            <div className="admin-user-detail-grid">
              <DetailItem
                icon={<User size={17} />}
                label="Nama lengkap"
                value={selectedUser.name}
              />

              <DetailItem
                icon={<Mail size={17} />}
                label="Alamat email"
                value={selectedUser.email}
              />

              <DetailItem
                icon={<Phone size={17} />}
                label="Nomor handphone"
                value={selectedUser.phone_number || 'Belum diisi'}
              />

              <DetailItem
                icon={<Home size={17} />}
                label="Alamat lengkap"
                value={selectedUser.address || 'Belum diisi'}
              />

              <DetailItem
                icon={<MapPin size={17} />}
                label="Tempat lahir"
                value={selectedUser.place_of_birth || 'Belum diisi'}
              />

              <DetailItem
                icon={<CalendarDays size={17} />}
                label="Tanggal lahir"
                value={formatBirthDate(selectedUser.date_of_birth)}
              />
            </div>

            <div className="admin-user-modal-footer">
              <span>ID Pengguna: {selectedUser.id}</span>

              <button
                type="button"
                onClick={() => setSelectedUser(null)}
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      )}

      {/* MODAL TAMBAH PETUGAS */}
      {showCreateForm && (
        <div
          className="admin-user-modal-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) {
              closeCreateForm()
            }
          }}
        >
          <section
            className="admin-create-petugas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-create-petugas-title"
          >
            <div className="admin-user-modal-heading">
              <div>
                <span className="admin-user-modal-eyebrow">
                  MANAJEMEN PENGGUNA
                </span>

                <h2 id="admin-create-petugas-title">
                  Tambah Petugas
                </h2>

                <p>
                  Lengkapi data petugas baru. Semua data wajib diisi.
                </p>
              </div>

              <button
                type="button"
                className="admin-user-modal-close"
                aria-label="Tutup form"
                disabled={saving}
                onClick={closeCreateForm}
              >
                <X size={19} />
              </button>
            </div>

            <form
              className="admin-create-petugas-form"
              onSubmit={handleCreatePetugas}
            >
              <div className="admin-create-photo-section">
                <label
                  htmlFor="admin-petugas-photo"
                  className="admin-create-photo-picker"
                >
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Preview foto petugas"
                    />
                  ) : (
                    <span>
                      <Camera size={25} />
                      <strong>Pilih Foto Profil</strong>
                      <small>JPG atau PNG, maksimal 5 MB</small>
                    </span>
                  )}
                </label>

                <input
                  id="admin-petugas-photo"
                  type="file"
                  accept="image/jpeg,image/png"
                  hidden
                  onChange={handlePhotoChange}
                />

                <div>
                  <strong>Foto Profil Petugas</strong>
                  <small>
                    Foto wajib diunggah sebelum akun dibuat.
                  </small>
                  {selectedPhoto && (
                    <span className="admin-create-photo-name">
                      <CheckCircle2 size={13} />
                      {selectedPhoto.name}
                    </span>
                  )}
                </div>
              </div>

              <div className="admin-create-form-grid">
                <div className="admin-create-field">
                  <label htmlFor="petugas-name">
                    Nama Lengkap
                  </label>
                  <input
                    id="petugas-name"
                    name="name"
                    value={form.name}
                    onChange={handleFormChange}
                    placeholder="Nama lengkap petugas"
                    required
                    maxLength={100}
                  />
                </div>

                <div className="admin-create-field">
                  <label htmlFor="petugas-phone">
                    Nomor Handphone
                  </label>
                  <input
                    id="petugas-phone"
                    name="phone_number"
                    type="tel"
                    value={form.phone_number}
                    onChange={handleFormChange}
                    placeholder="081234567890"
                    required
                  />
                </div>

                <div className="admin-create-field admin-create-field-full">
                  <label htmlFor="petugas-address">
                    Alamat Lengkap
                  </label>
                  <input
                    id="petugas-address"
                    name="address"
                    value={form.address}
                    onChange={handleFormChange}
                    placeholder="Jalan, RT/RW, desa, kecamatan"
                    required
                  />
                </div>

                <div className="admin-create-field">
                  <label htmlFor="petugas-birth-place">
                    Tempat Lahir
                  </label>
                  <input
                    id="petugas-birth-place"
                    name="place_of_birth"
                    value={form.place_of_birth}
                    onChange={handleFormChange}
                    placeholder="Kota tempat lahir"
                    required
                  />
                </div>

                <div className="admin-create-field">
                  <label htmlFor="petugas-birth-date">
                    Tanggal Lahir
                  </label>
                  <input
                    id="petugas-birth-date"
                    name="date_of_birth"
                    type="date"
                    value={form.date_of_birth}
                    max={getLocalDateString()}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="admin-create-field admin-create-field-full">
                  <label htmlFor="petugas-email">
                    Alamat Email
                  </label>
                  <input
                    id="petugas-email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleFormChange}
                    placeholder="petugas@email.com"
                    autoComplete="off"
                    required
                  />
                </div>

                <div className="admin-create-field">
                  <label htmlFor="petugas-password">
                    Password Awal
                  </label>
                  <input
                    id="petugas-password"
                    name="password"
                    type="password"
                    value={form.password}
                    onChange={handleFormChange}
                    placeholder="Minimal 8 karakter"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>

                <div className="admin-create-field">
                  <label htmlFor="petugas-confirm-password">
                    Konfirmasi Password
                  </label>
                  <input
                    id="petugas-confirm-password"
                    name="confirmPassword"
                    type="password"
                    value={form.confirmPassword}
                    onChange={handleFormChange}
                    placeholder="Ulangi password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              </div>

              {formError && (
                <div
                  className="admin-error-v2"
                  role="alert"
                >
                  {formError}
                </div>
              )}

              <div className="admin-create-role-note">
                <UserRound size={16} />
                Role akun akan otomatis dibuat sebagai Petugas.
              </div>

              <div className="admin-create-actions">
                <button
                  type="button"
                  className="admin-create-cancel"
                  disabled={saving}
                  onClick={closeCreateForm}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="admin-add-petugas-button"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <LoaderCircle
                        size={16}
                        className="admin-create-spinner"
                      />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      Buat Akun Petugas
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AdminLayout>
  )
}
