import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/auth/AuthPage";
import AuthCallback from "./pages/auth/AuthCallback";

import DashboardWarga from "./pages/DashboardWarga";
import BuatLaporan from "./pages/warga/BuatLaporan";
import RiwayatLaporan from "./pages/warga/RiwayatLaporan";
import DetailLaporan from "./pages/warga/DetailLaporan";
import ProfilWarga from "./pages/warga/ProfilWarga";

import DashboardAdmin from "./pages/admin/DashboardAdmin";
import VerifikasiLaporan from "./pages/admin/VerifikasiLaporan";
import DaftarLaporan from "./pages/admin/DaftarLaporan";
import DaftarPenanganan from "./pages/admin/DaftarPenanganan";
import DaftarPengguna from "./pages/admin/DaftarPengguna";

import DashboardPetugas from "./pages/petugas/DashboardPetugas";
import DaftarTugasPetugas from "./pages/petugas/DaftarTugasPetugas";
import TugasSelesaiPetugas from "./pages/petugas/TugasSelesaiPetugas";
import ProfilPetugas from "./pages/petugas/ProfilPetugas";

import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<LandingPage />}
        />

        <Route
          path="/login"
          element={<AuthPage mode="login" />}
        />

        <Route
          path="/register"
          element={<AuthPage mode="register" />}
        />

        {/* CALLBACK GOOGLE */}
        <Route
          path="/auth/callback"
          element={<AuthCallback />}
        />

        {/* ================= WARGA ================= */}

        <Route
          path="/warga/dashboard"
          element={
            <ProtectedRoute allowedRoles={["warga"]}>
              <DashboardWarga />
            </ProtectedRoute>
          }
        />

        <Route
          path="/warga/laporan/buat"
          element={
            <ProtectedRoute allowedRoles={["warga"]}>
              <BuatLaporan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/warga/riwayat"
          element={
            <ProtectedRoute allowedRoles={["warga"]}>
              <RiwayatLaporan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/warga/riwayat/:id"
          element={
            <ProtectedRoute allowedRoles={["warga"]}>
              <DetailLaporan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/warga/profil"
          element={
            <ProtectedRoute allowedRoles={["warga"]}>
              <ProfilWarga />
            </ProtectedRoute>
          }
        />

        {/* ================= ADMIN ================= */}

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DashboardAdmin />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/verifikasi"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <VerifikasiLaporan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/penanganan"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DaftarPenanganan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/laporan"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DaftarLaporan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/pengguna"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DaftarPengguna />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/laporan/:id"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DetailLaporan />
            </ProtectedRoute>
          }
        />

        {/* ================= PETUGAS ================= */}

        <Route
          path="/petugas/dashboard"
          element={
            <ProtectedRoute allowedRoles={["petugas"]}>
              <DashboardPetugas />
            </ProtectedRoute>
          }
        />

        <Route
          path="/petugas/tugas"
          element={
            <ProtectedRoute allowedRoles={["petugas"]}>
              <DaftarTugasPetugas />
            </ProtectedRoute>
          }
        />

        <Route
          path="/petugas/tugas-selesai"
          element={
            <ProtectedRoute allowedRoles={["petugas"]}>
              <TugasSelesaiPetugas />
            </ProtectedRoute>
          }
        />

        <Route
          path="/petugas/profil"
          element={
            <ProtectedRoute allowedRoles={["petugas"]}>
              <ProfilPetugas />
            </ProtectedRoute>
          }
        />

        <Route
          path="/petugas/laporan/:id"
          element={
            <ProtectedRoute allowedRoles={["petugas"]}>
              <DetailLaporan />
            </ProtectedRoute>
          }
        />

        {/* ================= ROUTE TIDAK DITEMUKAN ================= */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;