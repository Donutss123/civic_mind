
import multer from "multer";
import { Request, Response, NextFunction } from "express";

// Menyimpan file sementara di memori sebelum diproses.
const storage = multer.memoryStorage();

// Hanya menerima foto JPEG dan PNG.
const fileFilter: multer.Options["fileFilter"] = (_req, file, callback) => {
  const allowedTypes = ["image/jpeg", "image/png"];

  if (!allowedTypes.includes(file.mimetype)) {
    return callback(new Error("Format foto harus JPG atau PNG"));
  }

  callback(null, true);
};

// Konfigurasi Multer.
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});

// Middleware upload satu foto dengan penanganan error JSON.
const uploadSinglePhoto = upload.single("photo");

export const uploadPhoto = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  uploadSinglePhoto(req, res, (error) => {
    if (!error) {
      return next();
    }

    // Menangani error bawaan Multer.
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "Ukuran foto maksimal 5 MB",
        });
      }

      if (
        error.code === "LIMIT_FILE_COUNT" ||
        error.code === "LIMIT_UNEXPECTED_FILE"
      ) {
        return res.status(400).json({
          success: false,
          message: "Laporan hanya boleh memiliki satu foto",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Upload foto gagal",
      });
    }

    // Menangani error format file dari fileFilter.
    if (error instanceof Error) {
      if (error.message === "Format foto harus JPG atau PNG") {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }
    }

    // Menangani error upload lainnya.
    return res.status(400).json({
      success: false,
      message: "Terjadi kesalahan saat mengunggah foto",
    });
  });
};
