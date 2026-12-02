import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/database";
import { supabase } from "../config/supabase";
import { getUserProfileById } from "../services/userProfile.service";

// =====================================================
// GOOGLE LOGIN
// =====================================================

export async function googleLogin(req: Request, res: Response) {
  let client: any = null;
  let transactionStarted = false;

  try {
    // 1. Ambil access token Supabase dari frontend.
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Token Google tidak ditemukan"
      });
    }

    const supabaseAccessToken = authorization.slice(7).trim();

    if (!supabaseAccessToken) {
      return res.status(401).json({
        success: false,
        message: "Token autentikasi tidak valid"
      });
    }

    // 2. Verifikasi token langsung ke Supabase.
    const {
      data: { user: googleUser },
      error: authError
    } = await supabase.auth.getUser(supabaseAccessToken);

    if (authError || !googleUser) {
      return res.status(401).json({
        success: false,
        message: "Autentikasi Google gagal. Silakan coba kembali."
      });
    }

    // 3. Pastikan akun Google memiliki email terverifikasi.
    if (
      !googleUser.email ||
      !googleUser.email_confirmed_at
    ) {
      return res.status(403).json({
        success: false,
        message: "Akun Google harus memiliki email terverifikasi"
      });
    }

    const email = googleUser.email.trim().toLowerCase();

    const metadata = googleUser.user_metadata ?? {};

    const metadataName =
      metadata.full_name ||
      metadata.name ||
      metadata.user_name;

    const name =
      typeof metadataName === "string" && metadataName.trim()
        ? metadataName.trim().slice(0, 100)
        : email.split("@")[0].slice(0, 100) || "Pengguna CivicMind";

    // 4. Mulai transaksi database.
    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // 5. Cari akun CivicMind menggunakan email.
    const existingResult = await client.query(
      `SELECT
         id,
         name,
         email,
         role,
         password_hash,
         supabase_auth_user_id
       FROM public.users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1
       FOR UPDATE`,
      [email]
    );

    let userId: number;
    let userRole: string;

    if (existingResult.rows.length > 0) {
      // =================================================
      // AKUN CIVICMIND SUDAH ADA
      // =================================================

      const existingUser = existingResult.rows[0];

      // Pastikan identitas Google belum terhubung
      // ke akun CivicMind yang berbeda.
      if (
        existingUser.supabase_auth_user_id &&
        existingUser.supabase_auth_user_id !== googleUser.id
      ) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(409).json({
          success: false,
          message:
            "Email ini sudah terhubung dengan identitas Google lain"
        });
      }

      // Hubungkan identitas Google dengan akun yang ditemukan.
      // Password lokal tidak diubah.
      await client.query(
        `UPDATE public.users
         SET
           supabase_auth_user_id = $1,
           auth_provider = CASE
             WHEN password_hash IS NULL THEN 'google'
             ELSE auth_provider
           END,
           updated_at = NOW()
         WHERE id = $2`,
        [
          googleUser.id,
          existingUser.id
        ]
      );

      userId = Number(existingUser.id);
      userRole = existingUser.role;

    } else {
      // =================================================
      // AKUN BARU DARI GOOGLE
      // Role awal otomatis warga.
      // =================================================

      const newUserResult = await client.query(
        `INSERT INTO public.users
          (
            name,
            email,
            password_hash,
            role,
            auth_provider,
            supabase_auth_user_id
          )
         VALUES
          ($1, $2, NULL, 'warga', 'google', $3)
         RETURNING id, role`,
        [
          name,
          email,
          googleUser.id
        ]
      );

      userId = Number(newUserResult.rows[0].id);
      userRole = newUserResult.rows[0].role;

      // Buat profil warga kosong.
      // Data pribadi dapat dilengkapi setelah login.
      await client.query(
        `INSERT INTO public.warga_profiles (user_id)
         VALUES ($1)
         ON CONFLICT (user_id) DO NOTHING`,
        [userId]
      );
    }

    // 6. Simpan transaksi.
    await client.query("COMMIT");
    transactionStarted = false;

    // 7. Ambil profil lengkap berdasarkan role.
    const fullUser = await getUserProfileById(userId);

    if (!fullUser) {
      throw new Error("Profil pengguna gagal diambil");
    }

    // 8. Buat JWT CivicMind.
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new Error("JWT_SECRET belum dikonfigurasi");
    }

    const token = jwt.sign(
      {
        id: userId,
        role: userRole
      },
      jwtSecret,
      {
        expiresIn: "1d"
      }
    );

    return res.status(200).json({
      success: true,
      message: "Login Google berhasil",
      data: {
        token,
        user: fullUser
      }
    });

  } catch (error: any) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "GOOGLE LOGIN ROLLBACK ERROR:",
          rollbackError
        );
      }
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message:
          "Akun Google atau email sudah terhubung dengan akun lain"
      });
    }

    console.error("GOOGLE LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat login menggunakan Google"
    });

  } finally {
    if (client) {
      client.release();
    }
  }
}