// File Upload and Validation Middleware using Multer and Magic Bytes
const multer = require('multer');
const AppError = require('../utils/AppError');
const { isAllowedFileType } = require('../utils/fileCheck');

const DEFAULT_MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function createUploadMiddleware(maxSizeBytes = DEFAULT_MAX_SIZE_BYTES) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxSizeBytes
    }
  });

  return (fieldName) => {
    const multerSingle = upload.single(fieldName);

    return (req, res, next) => {
      multerSingle(req, res, (err) => {
        if (err) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            const limitMb = Math.round(maxSizeBytes / (1024 * 1024));
            return next(new AppError('FILE_TOO_LARGE', `File size exceeds maximum limit of ${limitMb} MB`, 413));
          }
          return next(new AppError('VALIDATION', err.message || 'File upload error', 400));
        }

        if (req.file) {
          // Verify actual file content via magic bytes (not just extension/mimetype)
          if (!isAllowedFileType(req.file.buffer)) {
            return next(
              new AppError(
                'FILE_TYPE_NOT_ALLOWED',
                'Invalid file type. Only JPG, PNG, and PDF files are allowed',
                415
              )
            );
          }
        }

        next();
      });
    };
  };
}

const uploadFile = createUploadMiddleware(DEFAULT_MAX_SIZE_BYTES);

module.exports = {
  uploadFile,
  createUploadMiddleware
};
