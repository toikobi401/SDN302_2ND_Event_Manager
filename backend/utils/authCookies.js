// Chủ sở hữu: TV1 — BR-08: refresh token chỉ gửi qua cookie HttpOnly.
const COOKIE_NAME = 'refreshToken';
const cookieOptions = () => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth',
});

function readRefreshCookie(req) {
  const cookie = (req.get('Cookie') || '').split(';').map((item) => item.trim())
    .find((item) => item.startsWith(`${COOKIE_NAME}=`));
  return cookie ? cookie.slice(COOKIE_NAME.length + 1) : undefined;
}

function sendSession(res, status, session) {
  const { refreshToken, expiresAt, ...body } = session;
  res.cookie(COOKIE_NAME, refreshToken, {
    ...cookieOptions(), maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  });
  return res.status(status).json(body);
}

function clearRefreshCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

module.exports = { readRefreshCookie, sendSession, clearRefreshCookie };
