
import { randomUUID } from "crypto";
import sharp from "sharp";
import { Express } from "express";
import { supabase, STORAGE_BUCKET } from "../config/supabase";

export async function uploadProfilePhoto(
  userId: string,
  file: Express.Multer.File
): Promise<string> {
  const compressedPhoto = await sharp(file.buffer)
    .rotate()
    .resize(512, 512, {
      fit: "inside",
      withoutEnlargement: true
    })
    .jpeg({ quality: 85 })
    .toBuffer();

  const filePath = `profiles/${userId}/${randomUUID()}.jpg`;

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, compressedPhoto, {
      contentType: "image/jpeg",
      upsert: false
    });

  if (error) {
    throw error;
  }

  return filePath;
}

export async function deleteProfilePhoto(filePath: string) {
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .remove([filePath]);

  if (error) {
    console.error("GAGAL MENGHAPUS FOTO PROFIL:", error);
  }
}

export async function getProfilePhotoUrl(filePath: string) {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(filePath, 3600);

  if (error) {
    throw error;
  }

  return data.signedUrl;
}
