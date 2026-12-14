// Chủ sở hữu: TV1 — BR-08: access token 15 phút, refresh token 7 ngày.
const ACCESS_TOKEN_SECONDS = 15 * 60;
const REFRESH_TOKEN_MS = 7 * 24 * 60 * 60 * 1000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:3000';

module.exports = { ACCESS_TOKEN_SECONDS, REFRESH_TOKEN_MS, FRONTEND_ORIGIN };
