// Express App Configuration (TECHNICAL_STANDARDS.md & API_CONTRACT.md)
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const getCorsMiddleware = require('./config/cors');
const requestId = require('./middleware/requestId');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');
const { envConfig } = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiter');

const app = express();

// Trust reverse proxies (Render / Cloudflare) – TRUST_PROXY env se (default 1)
app.set('trust proxy', envConfig.TRUST_PROXY);

// Security headers
app.use(helmet());

// CORS with credentials
app.use(getCorsMiddleware());

// Request tracking ID
app.use(requestId);

// Parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Global rate limit: 300 requests / 15 min per IP (FUNC-S1)
// Auth/public/OTP limiters routes ke andar pehle jaise lagte rahenge
app.use('/api', apiLimiter);

// Mount API routes under /api
app.use('/api', routes);

// Catch 404
app.use(notFound);

// Central error handler
app.use(errorHandler);

module.exports = app;
