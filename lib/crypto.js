const crypto = require('node:crypto');
const { promisify } = require('node:util');

const pbkdf2Async = promisify(crypto.pbkdf2);

const ITERATIONS = 65536;
const KEY_LENGTH = 32; // 256 bits, matching PasswordHasher.java
const SALT_LENGTH = 16;

function hashPassword(plainPassword) {
  if (!plainPassword) {
    throw new Error('Password cannot be empty.');
  }
  const salt = crypto.randomBytes(SALT_LENGTH);
  const derived = crypto.pbkdf2Sync(plainPassword, salt, ITERATIONS, KEY_LENGTH, 'sha256');
  return `${ITERATIONS}:${salt.toString('base64')}:${derived.toString('base64')}`;
}

async function hashPasswordAsync(plainPassword) {
  if (!plainPassword) {
    throw new Error('Password cannot be empty.');
  }
  const salt = crypto.randomBytes(SALT_LENGTH);
  const derived = await pbkdf2Async(plainPassword, salt, ITERATIONS, KEY_LENGTH, 'sha256');
  return `${ITERATIONS}:${salt.toString('base64')}:${derived.toString('base64')}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash || !storedHash.trim()) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3) {
    return false;
  }
  const iterations = Number.parseInt(parts[0], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) {
    return false;
  }
  try {
    const salt = Buffer.from(parts[1], 'base64');
    const expected = Buffer.from(parts[2], 'base64');
    const actual = crypto.pbkdf2Sync(plainPassword, salt, iterations, expected.length, 'sha256');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

async function verifyPasswordAsync(plainPassword, storedHash) {
  if (!plainPassword || !storedHash || !storedHash.trim()) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3) {
    return false;
  }
  const iterations = Number.parseInt(parts[0], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) {
    return false;
  }
  try {
    const salt = Buffer.from(parts[1], 'base64');
    const expected = Buffer.from(parts[2], 'base64');
    const actual = await pbkdf2Async(plainPassword, salt, iterations, expected.length, 'sha256');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function getSessionSecret() {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured) {
    return configured;
  }
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET environment variable must be configured in production.');
  }
  return 'dev-local-session-secret-not-for-production';
}

function signPayload(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyPayload(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const dot = token.indexOf('.');
  if (dot <= 0) {
    return null;
  }
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function signSession(user) {
  return signPayload({
    uid: user.id,
    role: user.role,
    tv: Number(user.tokenVersion || 1),
    exp: Date.now() + 1000 * 60 * 60 * 12 // 12 hours
  });
}

function verifySession(token) {
  const parsed = verifyPayload(token);
  if (!parsed || typeof parsed.uid !== 'number') {
    return null;
  }
  return parsed;
}

function signOAuthState(expectedRole) {
  return signPayload({
    nonce: crypto.randomBytes(16).toString('base64url'),
    expectedRole: expectedRole === 'ADMIN' || expectedRole === 'STUDENT' ? expectedRole : null,
    exp: Date.now() + 1000 * 60 * 10 // 10 minutes
  });
}

function verifyOAuthState(token) {
  const parsed = verifyPayload(token);
  if (!parsed || typeof parsed.nonce !== 'string') {
    return null;
  }
  return parsed;
}

module.exports = {
  hashPassword,
  hashPasswordAsync,
  verifyPassword,
  verifyPasswordAsync,
  signSession,
  verifySession,
  signOAuthState,
  verifyOAuthState
};
