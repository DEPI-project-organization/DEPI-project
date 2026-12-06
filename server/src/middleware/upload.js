// ===== FILE: server/src/middleware/upload.js =====
// استبدلي محتوى الملف ده بالكامل بالمحتوى اللي تحت السطر ده

import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import ApiError from '../utils/ApiError.js';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

export const UPLOADS_DIR = path.join(moduleDir, '..', 'uploads');
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

function hasValidMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 8) return false;

  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === 'image/png') {
    const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return pngSignature.every((byte, index) => buffer[index] === byte);
  }

  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter(_req, file, callback) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(
        new ApiError(400, 'نوع الملف غير مدعوم، الرجاء رفع صورة بصيغة JPG أو PNG فقط')
      );
    }

    return callback(null, true);
  },
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: 1,
  },
});

export const uploadReportImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'حجم الصورة يتجاوز الحد الأقصى 5 ميجابايت'));
      }
      return next(new ApiError(400, 'فشل رفع الملف، تحقق من الصورة'));
    }

    if (error) {
      return next(error);
    }

    if (!req.file) {
      return next();
    }

    if (!hasValidMagicBytes(req.file.buffer, req.file.mimetype)) {
      return next(new ApiError(400, 'ملف الصورة تالف أو لا يطابق النوع المصرح به'));
    }

    return next();
  });
};

export const saveReportImage = async (req, res, next) => {
  if (!req.file) {
    return next();
  }

  try {
    await mkdir(UPLOADS_DIR, { recursive: true });

    const extension = EXTENSION_BY_MIME[req.file.mimetype];
    const filename = `${Date.now()}-${randomBytes(8).toString('hex')}${extension}`;
    const filepath = path.join(UPLOADS_DIR, filename);

    await writeFile(filepath, req.file.buffer);

    req.file.filename = filename;
    req.file.path = filepath;

    return next();
  } catch (writeError) {
    return next(writeError);
  }
};
