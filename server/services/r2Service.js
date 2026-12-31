// Cloudflare R2 Storage Service (STORAGE_SPEC.md & TECHNICAL_STANDARDS.md)
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

let s3Client = null;

function getR2Client() {
  if (s3Client) {
    return s3Client;
  }

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  s3Client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey
    }
  });

  return s3Client;
}

function generateRandomKey(folder = 'receipts', ext = 'jpg') {
  const uuid = crypto.randomUUID();
  const cleanExt = ext.replace(/^\./, '');
  return `${folder}/${uuid}.${cleanExt}`;
}

async function uploadPrivateFile(buffer, key, contentType = 'application/octet-stream') {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_UPLOADS || 'arabic-institute-uploads';

  // In test or non-configured environment, return mock key without failing
  if (!client || process.env.NODE_ENV === 'test') {
    return key;
  }

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: buffer,
    ContentType: contentType
  });

  await client.send(command);
  return key;
}

// R2-S1 – Signed GET URL expiry: default 300s, max 600s (STORAGE_SPEC.md section 1a)
function clampGetExpiry(expiresInSeconds) {
  const value = Math.floor(Number(expiresInSeconds));
  if (!Number.isFinite(value)) return 300;
  return Math.min(Math.max(value, 60), 600);
}

async function getPresignedGetUrl(key, expiresInSeconds = 300) {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_UPLOADS || 'arabic-institute-uploads';

  // R2-S1 – chhoti expiry (default 300s, zyada se zyada 600s)
  const expiresIn = clampGetExpiry(expiresInSeconds);

  if (!client || process.env.NODE_ENV === 'test') {
    // Return mock signed URL in test
    return `https://r2.mock.cloudflarestorage.com/${bucket}/${key}?mock_token=${crypto.randomBytes(16).toString('hex')}&expires=${expiresIn}`;
  }

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key
  });

  return getSignedUrl(client, command, { expiresIn });
}

// R2-S1 – Browser se direct PUT ke liye presigned URL (STORAGE_SPEC.md section 3)
async function getPresignedPutUrl(
  key,
  { contentType = 'application/pdf', contentLength, expiresIn = 300 } = {}
) {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_UPLOADS || 'arabic-institute-uploads';
  const ttl = Math.min(Math.max(Math.floor(Number(expiresIn) || 300), 60), 600);

  if (!client || process.env.NODE_ENV === 'test') {
    return {
      key,
      expiresIn: ttl,
      url: `https://r2.mock.cloudflarestorage.com/${bucket}/${key}?mock_token=${crypto.randomBytes(16).toString('hex')}&expires=${ttl}`
    };
  }

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
    ...(Number.isFinite(Number(contentLength)) ? { ContentLength: Number(contentLength) } : {})
  });

  const url = await getSignedUrl(client, command, { expiresIn: ttl });
  return { key, expiresIn: ttl, url };
}

// R2-S1 – Confirm ke waqt asli size/type check (HEAD, file download nahi)
async function headObject(key) {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_UPLOADS || 'arabic-institute-uploads';

  if (!client || process.env.NODE_ENV === 'test') {
    const lower = String(key || '').toLowerCase();
    let contentType = 'application/pdf';
    if (lower.endsWith('.mp4')) contentType = 'video/mp4';
    else if (lower.endsWith('.mov')) contentType = 'video/quicktime';
    else if (lower.endsWith('.webm')) contentType = 'video/webm';
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) contentType = 'image/jpeg';
    else if (lower.endsWith('.png')) contentType = 'image/png';
    return { key, exists: true, contentLength: 1024, contentType };
  }

  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return {
      key,
      exists: true,
      contentLength: Number(head.ContentLength) || 0,
      contentType: head.ContentType || ''
    };
  } catch (error) {
    if (error && (error.$metadata?.httpStatusCode === 404 || error.name === 'NotFound')) {
      return { key, exists: false, contentLength: 0, contentType: '' };
    }
    throw error;
  }
}

// R2-S1 – Object ka pehla buffer (magic-bytes check ke liye)
async function getObjectBytes(key, bytesToRead = 16) {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_UPLOADS || 'arabic-institute-uploads';

  if (!client || process.env.NODE_ENV === 'test') {
    const lower = String(key || '').toLowerCase();
    if (lower.endsWith('.webm')) {
      // EBML header
      return Buffer.from([0x1A, 0x45, 0xDF, 0xA3, 0x00, 0x00, 0x00, 0x00]).subarray(0, bytesToRead);
    }
    if (lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.m4v')) {
      // minimal ISO BMFF ftyp header
      const buf = Buffer.alloc(Math.max(bytesToRead, 12), 0);
      buf.writeUInt32BE(12, 0);
      buf.write('ftyp', 4, 'ascii');
      buf.write('isom', 8, 'ascii');
      return buf.subarray(0, bytesToRead);
    }
    return Buffer.from('%PDF-1.4\n', 'utf8').subarray(0, bytesToRead);
  }

  const command = new GetObjectCommand({ Bucket: bucket, Key: key, Range: `bytes=0-${bytesToRead - 1}` });
  const result = await client.send(command);
  if (typeof result.Body?.transformToByteArray === 'function') {
    return Buffer.from(await result.Body.transformToByteArray());
  }
  return Buffer.alloc(0);
}

// R2-S1 – Object delete (delete hamesha allowed hai, koi gate nahi)
async function deleteObject(key) {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_UPLOADS || 'arabic-institute-uploads';

  if (!client || process.env.NODE_ENV === 'test') {
    return true;
  }

  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  return true;
}

export {
  generateRandomKey,
  uploadPrivateFile,
  getPresignedGetUrl,
  getPresignedPutUrl,
  headObject,
  getObjectBytes,
  deleteObject
};

// Mutable object — purane CJS version me bhi yehi ek shared object milta tha,
// isliye tests isi ko stub karte hain. Sab consumers default import use karte
// hain (namespace import se stub propagate nahi hota).
const r2Service = {
  generateRandomKey,
  uploadPrivateFile,
  getPresignedGetUrl,
  getPresignedPutUrl,
  headObject,
  getObjectBytes,
  deleteObject
};

export default r2Service;
