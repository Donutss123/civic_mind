import { useState } from "react";
import { startGoogleLogin } from "../services/googleAuth";
import "./GoogleAuthButton.css";

interface GoogleAuthButtonProps {
  mode: "login" | "register";
}

function GoogleAuthButton({
  mode
}: GoogleAuthButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      await startGoogleLogin();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat memulai login Google."
      );

      setIsLoading(false);
    }
  };

  return (
    <div className="google-auth-container">
      <div className="google-auth-divider">
        <span>atau</span>
      </div>

      <button
        type="button"
        className="google-auth-button"
        onClick={handleGoogleLogin}
        disabled={isLoading}
      >
        <svg
          className="google-auth-icon"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
            transform="translate(0 0) scale(1)"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.67 5.95c4.48-4.14 7.1-10.24 7.1-17.6Z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.12.76-4.59l-7.98-6.19A23.93 23.93 0 0 0 0 24c0 3.87.93 7.55 2.56 10.78l7.97-6.19Z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.85l-7.67-5.95c-2.13 1.43-4.86 2.3-8.22 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
          />
        </svg>

        <span>
          {isLoading
            ? "Menghubungkan ke Google..."
            : mode === "register"
              ? "Daftar dengan Google"
              : "Masuk dengan Google"}
        </span>
      </button>

      {errorMessage && (
        <div
          className="google-auth-error"
          role="alert"
        >
          {errorMessage}
        </div>
      )}
    </div>
  );
}

export default GoogleAuthButton;