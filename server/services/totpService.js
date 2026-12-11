// TOTP 2FA Service using native crypto and RFC 6238 (AUTH_OTP_SPEC.md section 4 & 6)
const crypto = require('crypto');
const QRCode = require('qrcode');
const AppError = require('../utils/AppError');

// Base32 characters for standard authenticator secrets
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_CHARS[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_CHARS[(value << (5 - bits)) & 31];
  }

  return output;
}

function base32Decode(base32String) {
  const cleanStr = base32String.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < cleanStr.length; i++) {
    const index = BASE32_CHARS.indexOf(cleanStr[i]);
    if (index === -1) {
      continue;
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

// AES-256-GCM Encryption / Decryption with TOTP_ENC_KEY
function getEncryptionKey() {
  const rawKey = process.env.TOTP_ENC_KEY;
  if (!rawKey) {
    throw new Error('TOTP_ENC_KEY environment variable is not defined');
  }
  // Try base64 decoding or use SHA-256 hash to ensure 32 bytes
  let key = Buffer.from(rawKey, 'base64');
  if (key.length !== 32) {
    key = crypto.createHash('sha256').update(rawKey).digest();
  }
  return key;
}

function encryptTotpSecret(secret) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  let encrypted = cipher.update(secret, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  // Format: iv:authTag:encrypted
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function decryptTotpSecret(encryptedString) {
  if (!encryptedString) return null;
  const parts = encryptedString.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted TOTP secret format');
  }

  const [ivHex, authTagHex, encryptedData] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

// Generate RFC 6238 TOTP token for given secret and time step
function generateTotpToken(secretBase32, timeStepOffset = 0) {
  const keyBuffer = base32Decode(secretBase32);
  const step = Math.floor(Date.now() / 30000) + timeStepOffset;

  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigInt64BE(BigInt(step));

  const hmac = crypto.createHmac('sha1', keyBuffer).update(counterBuffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = codeInt % 1000000;
  return String(otp).padStart(6, '0');
}

// Verify TOTP token allowing +/- 1 window (30s drift)
function verifyTotpToken(token, secretBase32) {
  const cleanToken = String(token).trim();
  if (cleanToken.length !== 6) return false;

  for (let offset of [0, -1, 1]) {
    const candidate = generateTotpToken(secretBase32, offset);
    if (candidate === cleanToken) {
      return true;
    }
  }
  return false;
}

// Generate new random secret
function generateTotpSecret() {
  const randomBytes = crypto.randomBytes(20);
  return base32Encode(randomBytes);
}

// Build otpauth URL for Authenticator apps
function getOtpAuthUrl({ secret, email, issuer = 'Arabic Institute' }) {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const encIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
}

// Generate QR Code data URL
async function generateQrCodeDataUrl(otpauthUrl) {
  return QRCode.toDataURL(otpauthUrl);
}

// Recovery codes (8 codes of 10 alphanumeric chars)
function generateRecoveryCodes(count = 8) {
  const plainCodes = [];
  const hashedCodes = [];

  for (let i = 0; i < count; i++) {
    const code = crypto.randomBytes(5).toString('hex'); // 10 characters
    plainCodes.push(code);
    const hash = crypto.createHash('sha256').update(code).digest('hex');
    hashedCodes.push(hash);
  }

  return { plainCodes, hashedCodes };
}

function verifyRecoveryCode(plainCode, hashedCodes = []) {
  const hash = crypto.createHash('sha256').update(plainCode.trim().toLowerCase()).digest('hex');
  const index = hashedCodes.indexOf(hash);
  return { isValid: index !== -1, index, hash };
}

module.exports = {
  generateTotpSecret,
  encryptTotpSecret,
  decryptTotpSecret,
  generateTotpToken,
  verifyTotpToken,
  getOtpAuthUrl,
  generateQrCodeDataUrl,
  generateRecoveryCodes,
  verifyRecoveryCode
};
