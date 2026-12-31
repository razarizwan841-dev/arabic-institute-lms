// File Magic Bytes and Type Checker (TECHNICAL_STANDARDS.md & STORAGE_SPEC.md)

// Magic bytes signatures:
// JPEG: FF D8 FF
// PNG:  89 50 4E 47 0D 0A 1A 0A
// PDF:  25 50 44 46 2D (%PDF-)
// EXE:  4D 5A (MZ)
// MP4/MOV (QuickTime): .... ftyp
// WEBM: 1A 45 DF A3 (EBML)

function detectFileType(buffer) {
  if (!buffer || buffer.length < 4) {
    return null;
  }

  // Check for EXE (Windows executable)
  if (buffer[0] === 0x4D && buffer[1] === 0x5A) {
    return { ext: 'exe', mime: 'application/x-msdownload', isExecutable: true };
  }

  // Check for JPEG
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return { ext: 'jpg', mime: 'image/jpeg', isAllowed: true };
  }

  // Check for PNG
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0D &&
    buffer[5] === 0x0A &&
    buffer[6] === 0x1A &&
    buffer[7] === 0x0A
  ) {
    return { ext: 'png', mime: 'image/png', isAllowed: true };
  }

  // Check for PDF
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2D
  ) {
    return { ext: 'pdf', mime: 'application/pdf', isAllowed: true };
  }

  // Check for MP4/MOV (ISO BMFF / QuickTime) - "ftyp" at offset 4
  if (
    buffer.length >= 8 &&
    buffer[4] === 0x66 && // f
    buffer[5] === 0x74 && // t
    buffer[6] === 0x79 && // y
    buffer[7] === 0x70    // p
  ) {
    return { ext: 'mp4', mime: 'video/mp4', isAllowedVideo: true };
  }

  // Check for WEBM (EBML header)
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x1A &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xDF &&
    buffer[3] === 0xA3
  ) {
    return { ext: 'webm', mime: 'video/webm', isAllowedVideo: true };
  }

  return null;
}

function isAllowedFileType(buffer) {
  const fileType = detectFileType(buffer);
  if (!fileType || !fileType.isAllowed || fileType.isExecutable) {
    return false;
  }
  return true;
}

function isAllowedVideoType(buffer) {
  const fileType = detectFileType(buffer);
  if (!fileType || !fileType.isAllowedVideo || fileType.isExecutable) {
    return false;
  }
  return true;
}

export {
  detectFileType,
  isAllowedFileType,
  isAllowedVideoType
};
