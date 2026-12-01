
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FileCheck2,
  ClipboardList,
  ClipboardCheck,
  Users,
  LogOut,
  Leaf,
  Bell,
  Menu,
  X,
} from 'lucide-react'

import {
  clearSession,
  getCurrentUser,
  type AuthUser,
} from '../../services/auth'

import './AdminPages.css'

interface AdminLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
}

export default function AdminLayout({
  title,
  subtitle,
  children,
}: AdminLayoutProps) {
  const navigate = useNavigate()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let active = true

    const checkAdmin = async () => {
      try {
        const current = await getCurrentUser()

        if (!active) return

        if (!current || current.role !== 'admin') {
          clearSession()
          navigate('/login', { replace: true })
          return
        }

        setUser(current)
      } catch {
        if (active) {
          clearSession()
          navigate('/login', { replace: true })
        }
      } finally {
        if (active) setReady(true)
      }
    }

    void checkAdmin()

    return () => {
      active = false
    }
  }, [navigate])

  const logout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  if (!ready) {
    return (
      <div className="admin-loading-screen">
        Memeriksa sesi administrator...
      </div>
    )
  }

  return (
    <div className="admin-layout-v2">
      <aside
        className={`admin-sidebar-v2 ${
          mobileOpen ? 'is-open' : ''
        }`}
      >
        <NavLink
          to="/admin/dashboard"
          className="admin-brand-v2"
          onClick={() => setMobileOpen(false)}
        >
          <span className="admin-brand-icon-v2">
            <Leaf size={22} />
          </span>
          <span>CivicMind</span>
        </NavLink>

        <div className="admin-sidebar-label-v2">
          MENU ADMIN
        </div>

        <nav className="admin-navigation-v2">
          <NavLink
            to="/admin/dashboard"
            end
            className={({ isActive }) =>
              `admin-nav-item-v2 ${
                isActive ? 'active' : ''
              }`
            }
            onClick={() => setMobileOpen(false)}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/admin/verifikasi"
            className={({ isActive }) =>
              `admin-nav-item-v2 ${
                isActive ? 'active' : ''
              }`
            }
            onClick={() => setMobileOpen(false)}
          >
            <FileCheck2 size={18} />
            <span>Verifikasi Laporan</span>
          </NavLink>

          <NavLink
            to="/admin/penanganan"
            className={({ isActive }) =>
              `admin-nav-item-v2 ${
                isActive ? 'active' : ''
              }`
            }
            onClick={() => setMobileOpen(false)}
          >
            <ClipboardCheck size={18} />
            <span>Daftar Penanganan</span>
          </NavLink>

          <NavLink
            to="/admin/laporan"
            className={({ isActive }) =>
              `admin-nav-item-v2 ${
                isActive ? 'active' : ''
              }`
            }
            onClick={() => setMobileOpen(false)}
          >
            <ClipboardList size={18} />
            <span>Daftar Laporan</span>
          </NavLink>

          <NavLink
            to="/admin/pengguna"
            className={({ isActive }) =>
              `admin-nav-item-v2 ${
                isActive ? 'active' : ''
              }`
            }
            onClick={() => setMobileOpen(false)}
          >
            <Users size={18} />
            <span>Daftar Pengguna</span>
          </NavLink>
        </nav>

        <div className="admin-sidebar-bottom-v2">
          <div className="admin-help-card-v2">
            <div className="admin-help-icon-v2">
              <Leaf size={19} />
            </div>

            <strong>Kelola lingkungan bersama</strong>

            <p>
              Pantau laporan warga dan pastikan setiap
              permasalahan mendapatkan tindak lanjut yang tepat.
            </p>
          </div>

          <button
            type="button"
            className="admin-logout-v2"
            onClick={logout}
          >
            <LogOut size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          className="admin-mobile-overlay"
          aria-label="Tutup navigasi"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <main className="admin-main-v2">
        <header className="admin-topbar-v2">
          <button
            type="button"
            className="admin-mobile-toggle-v2"
            aria-label={
              mobileOpen ? 'Tutup menu' : 'Buka menu'
            }
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? (
              <X size={20} />
            ) : (
              <Menu size={20} />
            )}
          </button>

          <span className="admin-topbar-label-v2">
            Panel Administrasi
          </span>

          <div className="admin-topbar-right-v2">
            <span className="admin-bell-v2">
              <Bell size={18} />
            </span>

            <div className="admin-user-v2">
              <span className="admin-avatar-v2">
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </span>

              <span>
                <strong>{user?.name || 'Administrator'}</strong>
                <small>Admin Desa</small>
              </span>
            </div>
          </div>
        </header>

        <div className="admin-content-v2">
          <div className="admin-page-heading-v2">
            <div>
              <span className="admin-eyebrow-v2">
                ADMINISTRASI DESA
              </span>

              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
          </div>

          {children}

          <footer className="admin-footer-v2">
            <Leaf size={15} />
            CivicMind — Smart Community Platform
          </footer>
        </div>
      </main>
    </div>
  )
}
