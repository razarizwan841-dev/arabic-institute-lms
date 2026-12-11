// Request ID Middleware (TECHNICAL_STANDARDS.md section 3)
const crypto = require('crypto');

function requestId(req, res, next) {
  // Use existing header or generate a new 8-character hex ID
  const incomingId = req.headers['x-request-id'];
  const id = incomingId && typeof incomingId === 'string' && incomingId.trim() !== ''
    ? incomingId.trim()
    : crypto.randomBytes(4).toString('hex');

  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
}

module.exports = requestId;
