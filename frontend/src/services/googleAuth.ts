import { supabase } from "../lib/supabase";
import { apiRequest } from "./api";
import {
  saveSession,
  type AuthUser
} from "./auth";

interface GoogleLoginResponse {
  token: string;
  user: AuthUser;
}

// Gunakan domain utama agar callback tidak jatuh ke Site URL
// ketika login dimulai dari deployment preview Vercel.
const GOOGLE_AUTH_REDIRECT_URL =
  "https://civic-mind-pink.vercel.app/auth/callback";

// =====================================================
// MULAI LOGIN GOOGLE
// =====================================================

export async function startGoogleLogin(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: GOOGLE_AUTH_REDIRECT_URL,
      queryParams: {
        prompt: "select_account"
      }
    }
  });

  if (error) {
    throw new Error(error.message);
  }
}

// =====================================================
// SELESAIKAN LOGIN GOOGLE
// =====================================================

export async function completeGoogleLogin(
  authorizationCode?: string
): Promise<AuthUser> {
  // PKCE: tukarkan authorization code menjadi session secara eksplisit.
  if (authorizationCode) {
    const { error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(authorizationCode);

    if (exchangeError) {
      throw new Error(exchangeError.message);
    }
  }

  const {
    data: { session },
    error: sessionError
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(sessionError.message);
  }

  if (!session?.access_token) {
    throw new Error(
      "Sesi Google tidak ditemukan. Silakan coba login kembali."
    );
  }

  // Kirim access token Supabase ke backend CivicMind untuk diverifikasi.
  const response = await apiRequest<GoogleLoginResponse>(
    "/auth/google",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`
      }
    }
  );

  if (
    !response.success ||
    !response.data?.token ||
    !response.data?.user
  ) {
    throw new Error(
      response.message || "Login Google gagal."
    );
  }

  // Simpan JWT CivicMind, bukan access token Supabase.
  saveSession(response.data.token, response.data.user);

  return response.data.user;
}
