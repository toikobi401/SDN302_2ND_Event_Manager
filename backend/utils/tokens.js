// Chủ sở hữu: TV1 — BR-08: JWT chỉ dùng làm access token.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { ACCESS_TOKEN_SECONDS } = require('../constants/auth');

function signToken(id, sessionId) {
  return jwt.sign({ id: String(id), sessionId: String(sessionId) }, process.env.JWT_SECRET, {
    algorithm: 'HS256', expiresIn: ACCESS_TOKEN_SECONDS, jwtid: crypto.randomUUID(),
  });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return null;
    throw err;
  }
}

const newRefreshToken = () => crypto.randomBytes(32).toString('hex');
const hashRefreshToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const validRefreshToken = (token) => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);

module.exports = { signToken, verifyToken, newRefreshToken, hashRefreshToken, validRefreshToken };
