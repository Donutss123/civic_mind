
import { useEffect, useMemo, useState } from 'react'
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
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import {
  getAdminDirectoryUsers,
  type AdminDirectoryUser,
} from '../../services/admin'
import './DaftarPenggunaDetails.css'

type FilterRole = 'semua' | 'warga' | 'petugas'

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
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="admin-user-detail-item">
      <span className="admin-user-detail-icon">{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value || 'Belum diisi'}</strong>
      </div>
    </div>
  )
}

export default function DaftarPengguna() {
  const [users, setUsers] = useState<AdminDirectoryUser[]>([])
  const [filter, setFilter] = useState<FilterRole>('semua')
  const [search, setSearch] = useState('')
  const [selectedUser, setSelectedUser] =
    useState<AdminDirectoryUser | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getAdminDirectoryUsers()
      .then((data) => {
        if (active) setUsers(data)
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal mengambil daftar pengguna.'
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

  return (
    <AdminLayout
      title="Daftar Pengguna"
      subtitle="Lihat direktori dan informasi lengkap akun warga serta petugas CivicMind."
    >
      <section className="admin-panel-v2">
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
              Warga ({users.filter((u) => u.role === 'warga').length})
            </button>

            <button
              type="button"
              className={`admin-tab-v2 ${
                filter === 'petugas' ? 'active' : ''
              }`}
              onClick={() => setFilter('petugas')}
            >
              Petugas ({users.filter((u) => u.role === 'petugas').length})
            </button>
          </div>

          <div className="admin-user-search-wrap">
            <Search size={16} />

            <input
              className="admin-search-v2"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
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
                {filtered.map((user) => (
                  <tr key={String(user.id)}>
                    <td>
                      <div className="admin-user-name-v2">
                        <span className="admin-user-initial-v2">
                          {user.name.charAt(0).toUpperCase()}
                        </span>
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
          Admin dapat melihat data profil pengguna. Password dan
          password hash tetap dirahasiakan.
        </p>
      </section>

      {selectedUser && (
        <div
          className="admin-user-modal-overlay"
          onMouseDown={(event) => {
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
              <span className="admin-user-modal-avatar">
                {selectedUser.name.charAt(0).toUpperCase()}
              </span>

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
    </AdminLayout>
  )
}
