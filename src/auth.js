'use strict';
/* Admin auth: one password (from env), scrypt hash, HMAC-signed session cookie. */
const crypto = require('crypto');

const COOKIE = 'st_admin';
const TTL_MS = 12 * 3600 * 1000;

function hashPassword(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return 'scrypt$' + salt + '$' + h;
}

function verifyPassword(pw, stored) {
  if (!stored || !pw) return false;
  const [kind, salt, h] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !h) return false;
  const a = Buffer.from(crypto.scryptSync(String(pw), salt, 64).toString('hex'));
  const b = Buffer.from(h);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createAuth(env, log) {
  let stored = env.ADMIN_PASSWORD_HASH || (env.ADMIN_PASSWORD ? hashPassword(env.ADMIN_PASSWORD) : '');
  let secret = env.SESSION_SECRET;
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex');
    log.warn('SESSION_SECRET not set: using a random one (admins are logged out on every restart).');
  }
  if (!stored) log.warn('ADMIN_PASSWORD / ADMIN_PASSWORD_HASH not set: admin login is disabled.');

  function sign(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const mac = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    return body + '.' + mac;
  }

  function read(token) {
    if (!token || token.indexOf('.') < 0) return null;
    const [body, mac] = token.split('.');
    const expect = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    const a = Buffer.from(mac); const b = Buffer.from(expect);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const p = JSON.parse(Buffer.from(body, 'base64url').toString());
      return p.exp > Date.now() ? p : null;
    } catch { return null; }
  }

  function parseCookies(header) {
    const out = {};
    String(header || '').split(';').forEach((p) => {
      const i = p.indexOf('=');
      if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
    });
    return out;
  }

  const secure = env.NODE_ENV === 'production';
  function cookie(value, maxAgeSec) {
    return COOKIE + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAgeSec + (secure ? '; Secure' : '');
  }

  return {
    enabled: () => Boolean(stored),
    check: (pw) => verifyPassword(pw, stored),
    login(reply) {
      reply.header('Set-Cookie', cookie(sign({ role: 'admin', exp: Date.now() + TTL_MS }), TTL_MS / 1000));
    },
    logout(reply) { reply.header('Set-Cookie', cookie('', 0)); },
    session(req) { return read(parseCookies(req.headers.cookie)[COOKIE]); }
  };
}

module.exports = { createAuth, hashPassword, verifyPassword };
