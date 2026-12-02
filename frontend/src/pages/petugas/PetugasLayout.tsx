
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ClipboardList,
  CheckCircle2,
  UserRound,
  LogOut,
  Leaf,
  Menu,
  X,
} from 'lucide-react'

import {
  clearSession,
  getCurrentUser,
  type AuthUser,
} from '../../services/auth'

import './DashboardPetugas.css'
import './PetugasLayout.css'

interface PetugasLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
}

export default function PetugasLayout({
  title,
  subtitle,
  children,
}: PetugasLayoutProps) {
  const navigate = useNavigate()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)

  useEffect(() => {
    let active = true

    const checkSession = async () => {
      try {
        const currentUser = await getCurrentUser()

        if (!active) return

        if (!currentUser || currentUser.role !== 'petugas') {
          clearSession()
          navigate('/login', { replace: true })
          return
        }

        setUser(currentUser)
      } catch {
        if (active) {
          clearSession()
          navigate('/login', { replace: true })
        }
      } finally {
        if (active) setReady(true)
      }
    }

    void checkSession()

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    setAvatarFailed(false)
  }, [user?.avatar_url])

  const handleLogout = () => {
    clearSession()
    navigate('/login', { replace: true })
  }

  const closeMobileMenu = () => setMobileOpen(false)

  const navItems = [
    {
      to: '/petugas/dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard size={19} />,
      end: true,
    },
    {
      to: '/petugas/tugas',
      label: 'Daftar Tugas',
      icon: <ClipboardList size={19} />,
    },
    {
      to: '/petugas/tugas-selesai',
      label: 'Tugas Selesai',
      icon: <CheckCircle2 size={19} />,
    },
    {
      to: '/petugas/profil',
      label: 'Profil Saya',
      icon: <UserRound size={19} />,
    },
  ]

  if (!ready) {
    return (
      <div className="admin-loading-screen">
        Memeriksa sesi petugas...
      </div>
    )
  }

  return (
    <div className="admin-layout petugas-layout">
      <aside className="admin-sidebar">
        <NavLink
          to="/petugas/dashboard"
          className="admin-brand"
          onClick={closeMobileMenu}
        >
          <span className="admin-brand-icon">
            <Leaf size={22} />
          </span>
          <span>CivicMind</span>
        </NavLink>

        <div className="admin-sidebar-label">
          MENU PETUGAS
        </div>

        <nav className="admin-navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `admin-nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeMobileMenu}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-help-card">
            <div className="admin-help-icon">
              <Leaf size={20} />
            </div>

            <strong>Kerja nyata untuk lingkungan</strong>

            <p>
              Tindak lanjuti laporan warga dan bantu
              selesaikan permasalahan lingkungan.
            </p>
          </div>

          <button
            type="button"
            className="admin-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-mobile-menu-button"
            onClick={() => setMobileOpen((previous) => !previous)}
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          <div className="admin-mobile-brand">
            <Leaf size={21} />
            <strong>CivicMind</strong>
          </div>

          <div className="admin-topbar-label">
            Panel Petugas
          </div>

          <div className="admin-topbar-right">
            <div className="admin-user">
              <div className="admin-avatar petugas-topbar-avatar">
                {user?.avatar_url && !avatarFailed ? (
                  <img
                    src={user.avatar_url}
                    alt={`Foto profil ${user.name}`}
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  user?.name?.charAt(0).toUpperCase() || 'P'
                )}
              </div>

              <div>
                <strong>{user?.name || 'Petugas'}</strong>
                <small>Petugas Lapangan</small>
              </div>
            </div>
          </div>
        </header>

        {mobileOpen && (
          <nav className="admin-mobile-navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? 'active' : ''
                }
                onClick={closeMobileMenu}
              >
                {item.label}
              </NavLink>
            ))}

            <button type="button" onClick={handleLogout}>
              Keluar
            </button>
          </nav>
        )}

        <div className="admin-content">
          <section className="admin-welcome">
            <div>
              <span className="admin-eyebrow">
                PANEL PETUGAS
              </span>

              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
          </section>

          {children}

          <footer className="admin-footer">
            <Leaf size={16} />
            <span>CivicMind — Smart Community Platform</span>
          </footer>
        </div>
      </main>
    </div>
  )
}
