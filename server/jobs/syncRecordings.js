// Recording Sync Job – M4b (Drive folder -> Recording documents)
import Batch from '../models/Batch.js';
import Recording from '../models/Recording.js';
import * as driveService from '../services/driveService.js';

const COMPRESSION_STATUS = 'needs_compression';
const READY_STATUS = 'ready';
const MAX_COMPRESSION_HEIGHT = 720;
const MAX_COMPRESSION_SIZE_BYTES = 1024 * 1024 * 1024; // 1 GB

function isVideoFile(file) {
  const mime = file?.mimeType || file?.mime_type || '';
  const name = file?.name || '';
  if (mime) return String(mime).startsWith('video/');
  return /\.(mp4|mov|mkv|webm|avi)$/i.test(String(name));
}

async function syncRecordings() {
  const batches = await Batch.find({});
  const summary = {
    batches: 0,
    files: 0,
    created: 0,
    updated: 0,
    needsCompression: 0,
    failed: 0,
    skipped: []
  };

  for (const batch of batches) {
    try {
      let files;
      try {
        files = await driveService.listBatchFiles(batch);
      } catch (err) {
        summary.skipped.push({ batchId: batch._id, error: err?.code || 'INTERNAL' });
        console.error('[SYNC RECORDINGS] Failed to list batch files:', { batchId: batch._id, error: err?.message || err });
        continue;
      }

      for (const file of files || []) {
        try {
          if (!isVideoFile(file)) continue;

          const driveFileId = String(file.id || file.fileId || '');
          if (!driveFileId) continue;

          const title = file.name || `Recording ${driveFileId}`;
          const classDate = file.createdTime ? new Date(file.createdTime) : new Date();
          const fileSizeBytes = Number(file.size || 0);
          const height = Number(file.height ?? file.videoMediaMetadata?.height ?? 0) || 0;
          const needsCompression =
            height > MAX_COMPRESSION_HEIGHT || fileSizeBytes > MAX_COMPRESSION_SIZE_BYTES;

          const data = {
            batchId: batch._id,
            title,
            classDate,
            fileSizeBytes,
            status: needsCompression ? COMPRESSION_STATUS : READY_STATUS,
            isVisible: !needsCompression
          };

          const existing = await Recording.findOne({ driveFileId });
          if (existing) {
            await Recording.updateOne({ _id: existing._id }, { $set: data });
            summary.updated++;
          } else {
            await Recording.create({ ...data, driveFileId });
            summary.created++;
          }

          if (needsCompression) summary.needsCompression++;
          summary.files++;
        } catch (err) {
          summary.failed++;
          console.error('[SYNC RECORDINGS] Failed to process file:', {
            batchId: batch._id,
            fileId: file?.id || file?.fileId,
            error: err?.message || err
          });
        }
      }

      summary.batches++;
    } catch (err) {
      summary.failed++;
      console.error('[SYNC RECORDINGS] Failed to process batch:', { batchId: batch._id, error: err?.message || err });
    }
  }

  return summary;
}

export {
  syncRecordings
};
