import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { completeGoogleLogin } from "../../services/googleAuth";
import "./AuthCallback.css";

function getDashboardPath(role: string): string {
  switch (role) {
    case "admin":
      return "/admin/dashboard";
    case "petugas":
      return "/petugas/dashboard";
    case "warga":
      return "/warga/dashboard";
    default:
      return "/";
  }
}

function AuthCallback() {
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    const finishLogin = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const oauthError = params.get("error_description") || params.get("error");

        if (oauthError) {
          throw new Error(decodeURIComponent(oauthError.replace(/\+/g, " ")));
        }

        const code = params.get("code");
        if (!code) {
          throw new Error(
            "Kode autentikasi Google tidak ditemukan. Silakan coba login kembali."
          );
        }

        const user = await completeGoogleLogin(code);

        if (!isMounted) return;

        // Bersihkan code dari address bar setelah berhasil diproses.
        window.history.replaceState({}, document.title, "/auth/callback");
        navigate(getDashboardPath(user.role), { replace: true });
      } catch (error) {
        console.error("GOOGLE CALLBACK ERROR:", error);

        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Login Google gagal diselesaikan."
          );
        }
      }
    };

    void finishLogin();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  return (
    <main className="google-callback-page">
      <section className="google-callback-card">
        {errorMessage ? (
          <>
            <div className="google-callback-error-icon">!</div>
            <h1>Login Google gagal</h1>
            <p>{errorMessage}</p>
            <Link to="/login" className="google-callback-button">
              Kembali ke halaman login
            </Link>
          </>
        ) : (
          <>
            <div className="google-callback-spinner" />
            <h1>Memproses login...</h1>
            <p>
              CivicMind sedang memverifikasi akun Google
              dan menyiapkan dashboard kamu.
            </p>
          </>
        )}
      </section>
    </main>
  );
}

export default AuthCallback;
