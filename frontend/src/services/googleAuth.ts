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

// =====================================================
// MULAI LOGIN GOOGLE
// =====================================================

export async function startGoogleLogin(): Promise<void> {
  const redirectTo =
    `${window.location.origin}/auth/callback`;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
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

export async function completeGoogleLogin(): Promise<AuthUser> {
  // Ambil session hasil autentikasi Google.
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

  // Kirim access token ke backend CivicMind.
  // Backend akan memverifikasi token langsung ke Supabase.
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
  saveSession(
    response.data.token,
    response.data.user
  );

  return response.data.user;
}