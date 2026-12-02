import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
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
  const [searchParams] = useSearchParams();
  const [errorMessage, setErrorMessage] = useState(
    searchParams.get("native_error") || ""
  );

  useEffect(() => {
    if (errorMessage) return;

    let isMounted = true;

    const finishLogin = async () => {
      try {
        const user = await completeGoogleLogin();
        if (!isMounted) return;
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
  }, [errorMessage, navigate]);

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
