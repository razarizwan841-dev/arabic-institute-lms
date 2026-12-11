// Drive Service – stream seam for student lecture recordings (M4).
// The real Google Drive call is intentionally isolated here so tests can
// replace `streamRecording` with a deterministic stub.
//
// Contract:
//   streamRecording(driveFileId, range) -> {
//     stream,        // Node.js Readable
//     start,         // first byte (0-based)
//     end,           // last byte (inclusive)
//     total,         // total file size in bytes
//     contentType    // e.g. "video/mp4"
//   }
//   `range` is null for a full response, or { start, end } where `end` may be null.

const AppError = require('../utils/AppError');

let implementation = null;
let listImplementation = null;

function setStreamImplementation(fn) {
  implementation = fn;
}

function setListImplementation(fn) {
  listImplementation = fn;
}

async function streamRecording(driveFileId, range) {
  if (typeof implementation === 'function') {
    return implementation(driveFileId, range);
  }

  // Real Drive integration is not configured in this milestone's tests.
  throw new AppError('INTERNAL', 'Drive streaming is not configured', 500);
}

async function listBatchFiles(batch) {
  if (typeof listImplementation === 'function') {
    return listImplementation(batch);
  }

  // Real Drive integration is not configured in this milestone's tests.
  throw new AppError('INTERNAL', 'Drive listing is not configured', 500);
}

module.exports = {
  streamRecording,
  setStreamImplementation,
  listBatchFiles,
  setListImplementation
};
