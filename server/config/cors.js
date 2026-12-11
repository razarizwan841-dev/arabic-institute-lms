// Strict CORS configuration (FUNC-S1: CLIENT_ORIGIN comma-separated list)
const cors = require('cors');

// "https://a.com, https://b.com" -> ['https://a.com', 'https://b.com'] (trim + empty hatao)
function parseAllowedOrigins(value) {
  return String(value || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function getCorsOptions() {
  const allowedOrigins = parseAllowedOrigins(process.env.CLIENT_ORIGIN || 'http://localhost:5173');

  return cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server)
      if (!origin) {
        return callback(null, true);
      }
      // Exact match against the list (wildcard '*' support nahi)
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error(`CORS blocked: Origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Reauth', 'X-Request-Id']
  });
}

module.exports = getCorsOptions;
