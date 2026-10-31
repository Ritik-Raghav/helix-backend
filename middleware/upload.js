import multer from "multer";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";

const single = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0 },
}).single("file");

export function uploadSingleFile(req, res, next) {
  single(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(413, "FILE_TOO_LARGE", `Files must be ${env.MAX_UPLOAD_MB} MB or smaller.`));
    }
    next(new AppError(400, "INVALID_UPLOAD", "Please upload one file at a time."));
  });
}
