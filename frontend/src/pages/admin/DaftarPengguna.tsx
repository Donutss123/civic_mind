import { useEffect, useMemo, useState } from 'react'
import { Search, Users, UserRound } from 'lucide-react'
import AdminLayout from './AdminLayout'
import {
  getAdminDirectoryUsers,
  type AdminDirectoryUser,
} from '../../services/admin'

type FilterRole = 'semua' | 'warga' | 'petugas'

export default function DaftarPengguna() {
  const [users, setUsers] = useState<AdminDirectoryUser[]>([])

  const [filter, setFilter] = useState<FilterRole>('semua')
  const [search, setSearch] = useState('')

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
          String(user.id).toLowerCase().includes(term)

        return roleMatches && searchMatches
      }),
    [users, filter, search]
  )

  return (
    <AdminLayout
      title="Daftar Pengguna"
      subtitle="Lihat direktori akun warga dan petugas yang terdaftar di CivicMind."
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
              Warga (
              {users.filter((u) => u.role === 'warga').length}
              )
            </button>

            <button
              type="button"
              className={`admin-tab-v2 ${
                filter === 'petugas' ? 'active' : ''
              }`}
              onClick={() => setFilter('petugas')}
            >
              Petugas (
              {users.filter((u) => u.role === 'petugas').length}
              )
            </button>
          </div>

          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 12,
                top: 12,
                color: '#89998f',
              }}
            />

            <input
              className="admin-search-v2"
              style={{ paddingLeft: 36 }}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama, email, atau ID pengguna..."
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
                </tr>
              </thead>

              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id}>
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
                        {user.role === 'warga'
                          ? 'Warga'
                          : 'Petugas'}
                      </span>
                    </td>

                    <td>{user.id}</td>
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
          Direktori hanya menampilkan nama, email, role, dan ID.
          Informasi password tidak pernah ditampilkan.
        </p>
      </section>
    </AdminLayout>
  )
}