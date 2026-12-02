
import { pool } from "../config/database";
import { getProfilePhotoUrl } from "./profilePhoto.service";

export type ProfileRole = "admin" | "warga" | "petugas";

const profileTables: Record<ProfileRole, string> = {
  admin: "admin_profiles",
  warga: "warga_profiles",
  petugas: "petugas_profiles"
};

export function getProfileTable(role: string): string {
  if (!Object.prototype.hasOwnProperty.call(profileTables, role)) {
    throw new Error("Role pengguna tidak valid");
  }

  return profileTables[role as ProfileRole];
}

export async function getUserProfileById(
  userId: number | string
) {
  const userResult = await pool.query(
    `SELECT id, name, email, role
     FROM public.users
     WHERE id = $1`,
    [userId]
  );

  if (userResult.rows.length === 0) {
    return null;
  }

  const user = userResult.rows[0];
  const profileTable = getProfileTable(user.role);

  const profileResult = await pool.query(
    `SELECT
       phone_number,
       address,
       place_of_birth,
       date_of_birth,
       avatar_url
     FROM public.${profileTable}
     WHERE user_id = $1`,
    [userId]
  );

  const profile = profileResult.rows[0] ?? {};

  let avatarUrl: string | null = null;

  if (profile.avatar_url) {
    try {
      avatarUrl = await getProfilePhotoUrl(profile.avatar_url);
    } catch (error) {
      console.error(
        `GAGAL MEMBUAT SIGNED URL FOTO USER ${userId}:`,
        error
      );
    }
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as ProfileRole,
    phone_number: profile.phone_number ?? null,
    address: profile.address ?? null,
    place_of_birth: profile.place_of_birth ?? null,
    date_of_birth: profile.date_of_birth ?? null,
    avatar_url: avatarUrl
  };
}
