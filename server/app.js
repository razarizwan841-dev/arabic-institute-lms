// Express App Configuration (TECHNICAL_STANDARDS.md & API_CONTRACT.md)
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import getCorsMiddleware from './config/cors.js';
import requestId from './middleware/requestId.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';
import AppError from './utils/AppError.js';
import routes from './routes/index.js';
import { envConfig } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import mongoSanitize from './middleware/mongoSanitize.js';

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
app.use(mongoSanitize());

// Global rate limit: 300 requests / 15 min per IP (FUNC-S1)
// Auth/public/OTP limiters routes ke andar pehle jaise lagte rahenge
app.use('/api', apiLimiter);

// Mount API routes under /api
app.use('/api', routes);

// Catch 404
app.use(notFound);

// Central error handler
app.use(errorHandler);

export default app;
