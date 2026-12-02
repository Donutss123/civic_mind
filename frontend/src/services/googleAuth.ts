import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { supabase } from "../lib/supabase";
import { apiRequest } from "./api";
import { saveSession, type AuthUser } from "./auth";

interface GoogleLoginResponse {
  token: string;
  user: AuthUser;
}

export async function startGoogleLogin(): Promise<void> {
  const isNative = Capacitor.isNativePlatform();
  const redirectTo = isNative
    ? "com.civicmind.app://auth/callback"
    : `${window.location.origin}/auth/callback`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: isNative,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error) throw new Error(error.message);

  if (isNative) {
    if (!data.url) throw new Error("URL login Google tidak tersedia.");
    await Browser.open({ url: data.url });
  }
}

export async function completeGoogleLoginFromUrl(url: string): Promise<AuthUser> {
  const callbackUrl = new URL(url);
  const code = callbackUrl.searchParams.get("code");

  if (!code) {
    throw new Error("Kode autentikasi Google tidak ditemukan pada callback.");
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw new Error(error.message);

  return completeGoogleLogin();
}

export async function completeGoogleLogin(): Promise<AuthUser> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) throw new Error(sessionError.message);

  if (!session?.access_token) {
    throw new Error("Sesi Google tidak ditemukan. Silakan coba login kembali.");
  }

  const response = await apiRequest<GoogleLoginResponse>("/auth/google", {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  if (!response.success || !response.data?.token || !response.data?.user) {
    throw new Error(response.message || "Login Google gagal.");
  }

  saveSession(response.data.token, response.data.user);
  return response.data.user;
}
