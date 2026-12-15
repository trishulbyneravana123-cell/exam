const crypto = require('node:crypto');
const { getDb, isAuthorizedAdminEmail } = require('./db');
const {
  ARENA_GAME_MAP,
  ARENA_BADGES,
  DIFFICULTIES,
  getTodayIsoDate,
  getDailyChallenge,
  buildClientChallenge,
  checkSingleArenaItem,
  gradeArenaSubmission,
  evaluateBadges,
  computeNextStreak,
  fetchStudentArenaDashboard,
  fetchAdminArenaAnalytics
} = require('./arena');
const {
  hashPassword,
  hashPasswordAsync,
  verifyPassword,
  verifyPasswordAsync,
  signSession,
  verifySession,
  signOAuthState,
  verifyOAuthState
} = require('./crypto');

const RATE_LIMIT_BUCKETS = new Map();

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(bucketKey, maxHits, windowMs) {
  const now = Date.now();
  let hits = RATE_LIMIT_BUCKETS.get(bucketKey);
  if (!hits) {
    hits = [];
    RATE_LIMIT_BUCKETS.set(bucketKey, hits);
  }
  const cutoff = now - windowMs;
  while (hits.length > 0 && hits[0] <= cutoff) {
    hits.shift();
  }
  if (hits.length >= maxHits) {
    const retryAfterSec = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
    throw new HttpError(429, `Too many attempts. Please wait ${retryAfterSec} seconds and try again.`);
  }
  hits.push(now);
  if (RATE_LIMIT_BUCKETS.size > 5000) {
    RATE_LIMIT_BUCKETS.clear();
  }
}

function enforceSameOrigin(req, method) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return;
  }
  const origin = req.headers.origin;
  if (!origin || origin === 'null') {
    return;
  }
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (!host) {
    return;
  }
  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (originHost !== host) {
      throw new HttpError(403, 'Cross-origin state-changing request rejected.');
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(403, 'Invalid request Origin header.');
  }
}

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,30}$/;
const USN_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,24}$/;
const EMAIL_RE = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireNonBlank(value, fieldName, minLength, maxLength) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${fieldName} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw new HttpError(400, `${fieldName} must be at least ${minLength} characters.`);
  }
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldName} must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

function validateUsername(username) {
  const trimmed = requireNonBlank(username, 'Username', 3, 30);
  if (!USERNAME_RE.test(trimmed)) {
    throw new HttpError(400, 'Username may contain only letters, numbers, dots, underscores, and hyphens (3-30 chars).');
  }
  return trimmed;
}

function validateUsn(usn) {
  const trimmed = requireNonBlank(usn, 'USN', 3, 25);
  if (!USN_RE.test(trimmed)) {
    throw new HttpError(400, 'USN may contain only letters, numbers, hyphens, and underscores (3-25 chars).');
  }
  return trimmed.toUpperCase();
}

function validateOptionalUsn(usn) {
  if (typeof usn !== 'string' || !usn.trim()) {
    return null;
  }
  return validateUsn(usn);
}

function validateEmail(email) {
  const trimmed = requireNonBlank(email, 'Email', 5, 100);
  if (!EMAIL_RE.test(trimmed)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return trimmed.toLowerCase();
}

function validatePassword(password, confirmPassword) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new HttpError(400, 'Password is required.');
  }
  if (password.length < 6) {
    throw new HttpError(400, 'Password must be at least 6 characters long.');
  }
  if (password.length > 72) {
    throw new HttpError(400, 'Password must not exceed 72 characters.');
  }
  if (!password.trim()) {
    throw new HttpError(400, 'Password cannot consist only of spaces.');
  }
  if (confirmPassword !== undefined && confirmPassword !== null && password !== confirmPassword) {
    throw new HttpError(400, 'Password and Confirm Password do not match.');
  }
}

function validateInt(raw, fieldName, min, max) {
  const num = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? '').trim(), 10);
  if (!Number.isInteger(num)) {
    throw new HttpError(400, `${fieldName} must be a valid whole number.`);
  }
  if (num < min || num > max) {
    throw new HttpError(400, `${fieldName} must be between ${min} and ${max}.`);
  }
  return num;
}

async function generateUniqueUsernameFromEmail(db, cleanEmail) {
  let local = cleanEmail.slice(0, cleanEmail.indexOf('@')).replace(/[^a-zA-Z0-9._-]/g, '');
  if (local.length < 3) {
    local = `${local}student`.slice(0, 7);
  } else if (local.length > 24) {
    local = local.slice(0, 24);
  }
  let candidate = local;
  let suffix = 1;
  while (await db.get('SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [candidate])) {
    suffix += 1;
    candidate = `${local}${suffix}`;
  }
  return candidate;
}

const USER_PUBLIC_COLS = 'id, full_name, username, usn, email, role, active, token_version, needs_password_setup, created_at';

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    fullName: row.full_name,
    username: row.username,
    usn: row.usn || null,
    email: row.email,
    role: row.role,
    active: Number(row.active) === 1,
    tokenVersion: Number(row.token_version ?? 1),
    needsPasswordSetup: Number(row.needs_password_setup ?? 0) === 1,
    createdAt: row.created_at
  };
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

function appendSetCookie(res, cookieStr) {
  const existing = res.getHeader ? res.getHeader('Set-Cookie') : undefined;
  if (!existing) {
    res.setHeader('Set-Cookie', cookieStr);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [existing, cookieStr]);
  }
}

function setSessionCookie(res, token) {
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  appendSetCookie(
    res,
    `oes_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200${secureFlag}`
  );
}

function clearSessionCookie(res) {
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  appendSetCookie(
    res,
    `oes_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`
  );
}

function setOAuthStateCookie(res, token) {
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  appendSetCookie(
    res,
    `oes_oauth_state=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600${secureFlag}`
  );
}

function clearOAuthStateCookie(res) {
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  appendSetCookie(
    res,
    `oes_oauth_state=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`
  );
}

function getBaseUrl(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:8080';
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = protoHeader
    ? String(protoHeader).split(',')[0].trim()
    : (process.env.VERCEL ? 'https' : 'http');
  return `${proto}://${host}`;
}

function getGoogleConfig(req) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = (process.env.GOOGLE_REDIRECT_URI || '').trim()
    || `${getBaseUrl(req)}/api/auth/google/callback`;
  return { clientId, clientSecret, redirectUri, enabled: Boolean(clientId && clientSecret) };
}

function redirectTo(res, location) {
  res.statusCode = 302;
  res.setHeader('Location', location);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}

function redirectAuthError(res, message) {
  clearOAuthStateCookie(res);
  return redirectTo(res, `/?authError=${encodeURIComponent(message)}`);
}

async function getAuthenticatedUser(req, db) {
  const cookies = parseCookies(req);
  const claims = verifySession(cookies.oes_session);
  if (!claims) return null;
  const row = await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [claims.uid]);
  if (!row || Number(row.active) !== 1) return null;
  const currentVersion = Number(row.token_version ?? 1);
  if (claims.tv !== undefined && Number(claims.tv) !== currentVersion) {
    return null;
  }
  return sanitizeUser(row);
}

async function requireUser(req, db) {
  const user = await getAuthenticatedUser(req, db);
  if (!user) {
    throw new HttpError(401, 'Authentication required. Please sign in.');
  }
  return user;
}

async function requireAdmin(req, db) {
  const user = await requireUser(req, db);
  if (user.role !== 'ADMIN') {
    throw new HttpError(403, 'Administrator privileges required.');
  }
  return user;
}

async function requireStudent(req, db) {
  const user = await requireUser(req, db);
  if (user.role !== 'STUDENT') {
    throw new HttpError(403, 'Student account required.');
  }
  return user;
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new HttpError(413, 'Request body too large.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(body);
}

function parseOptionalDatetime(raw, label) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return null;
  }
  const s = String(raw).trim();
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) {
    throw new HttpError(400, `${label} must be a valid date and time.`);
  }
  return new Date(ms).toISOString().slice(0, 19);
}

function getScheduleStatus(startsAt, endsAt, nowMs = Date.now()) {
  if (startsAt) {
    const startMs = Date.parse(startsAt.endsWith('Z') ? startsAt : `${startsAt}Z`);
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return 'UPCOMING';
    }
  }
  if (endsAt) {
    const endMs = Date.parse(endsAt.endsWith('Z') ? endsAt : `${endsAt}Z`);
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return 'CLOSED';
    }
  }
  return 'OPEN';
}

function mapExam(row) {
  const startsAt = row.starts_at || null;
  const endsAt = row.ends_at || null;
  return {
    id: Number(row.id),
    title: row.title,
    description: row.description || '',
    subject: row.subject,
    durationMinutes: Number(row.duration_minutes),
    totalMarks: Number(row.total_marks),
    passingMarks: Number(row.passing_marks),
    published: Number(row.is_published) === 1,
    allowMultipleAttempts: Number(row.allow_multiple_attempts) === 1,
    startsAt,
    endsAt,
    scheduleStatus: getScheduleStatus(startsAt, endsAt),
    createdBy: Number(row.created_by),
    createdAt: row.created_at,
    questionCount: Number(row.question_count ?? 0),
    attemptCount: Number(row.attempt_count ?? 0),
    alreadyAttempted: row.already_attempted !== undefined
      ? (row.already_attempted === true || Number(row.already_attempted) === 1)
      : undefined
  };
}

function mapQuestion(row, includeAnswers) {
  const q = {
    id: Number(row.id),
    examId: Number(row.exam_id),
    questionText: row.question_text,
    optionA: row.option_a,
    optionB: row.option_b,
    optionC: row.option_c,
    optionD: row.option_d,
    marks: Number(row.marks),
    createdAt: row.created_at
  };
  if (includeAnswers) {
    q.correctOption = row.correct_option;
    q.explanation = row.explanation || '';
  }
  return q;
}

function mapResult(row) {
  return {
    id: Number(row.id),
    examId: Number(row.exam_id),
    studentId: Number(row.student_id),
    score: Number(row.score),
    totalMarks: Number(row.total_marks),
    percentage: Number(row.percentage),
    correctCount: Number(row.correct_count),
    wrongCount: Number(row.wrong_count),
    unansweredCount: Number(row.unanswered_count),
    passed: Number(row.passed) === 1,
    timeTakenSeconds: Number(row.time_taken_seconds),
    submittedAt: row.submitted_at,
    examTitle: row.exam_title,
    subject: row.exam_subject,
    passingMarks: Number(row.passing_marks),
    studentName: row.student_name,
    studentUsername: row.student_username,
    studentUsn: row.student_usn || null
  };
}

const BASE_RESULT_SELECT = `
  SELECT r.id, r.exam_id, r.student_id, r.score, r.total_marks, r.percentage,
         r.correct_count, r.wrong_count, r.unanswered_count, r.passed,
         r.time_taken_seconds, r.submitted_at,
         e.title AS exam_title, e.subject AS exam_subject,
         COALESCE(r.passing_marks, e.passing_marks) AS passing_marks,
         u.full_name AS student_name, u.username AS student_username, u.usn AS student_usn
  FROM results r
  JOIN exams e ON e.id = r.exam_id
  JOIN users u ON u.id = r.student_id
`;

const BASE_EXAM_SELECT = `
  SELECT e.id, e.title, e.description, e.subject, e.duration_minutes,
         e.total_marks, e.passing_marks, e.is_published, e.allow_multiple_attempts,
         e.starts_at, e.ends_at, e.created_by, e.created_at,
         (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count,
         (SELECT COUNT(*) FROM results r WHERE r.exam_id = e.id) AS attempt_count
  FROM exams e
`;

function escapeCsv(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function sanitizeAnswerMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const qId = Number.parseInt(k, 10);
    if (!Number.isInteger(qId) || qId <= 0) continue;
    if (typeof v === 'string') {
      const opt = v.trim().toUpperCase();
      if (['A', 'B', 'C', 'D'].includes(opt)) {
        out[String(qId)] = opt;
      }
    }
  }
  return out;
}

function sanitizeFlagList(raw) {
  if (!Array.isArray(raw)) return [];
  const unique = new Set();
  for (const item of raw) {
    const qId = Number.parseInt(item, 10);
    if (Number.isInteger(qId) && qId > 0) unique.add(qId);
  }
  return [...unique];
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const rem = String(s % 60).padStart(2, '0');
  return `${mins}:${rem}`;
}

async function fetchStudentOverview(db, studentId) {
  const [statsRow, recentRows, historyRows, subjectRows, publishedRows] = await Promise.all([
    db.get(`
      SELECT
        (SELECT COUNT(*) FROM exams WHERE is_published = 1) AS published_exams,
        COUNT(*) AS total_submissions,
        COUNT(DISTINCT exam_id) AS distinct_exams,
        COALESCE(SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END), 0) AS passed_count,
        COALESCE(SUM(CASE WHEN passed = 0 THEN 1 ELSE 0 END), 0) AS failed_count,
        COALESCE(AVG(score), 0) AS avg_score,
        COALESCE(AVG(total_marks), 0) AS avg_total_marks,
        COALESCE(AVG(percentage), 0) AS avg_percentage,
        COALESCE(MAX(percentage), 0) AS highest_percentage,
        COALESCE(AVG(CASE WHEN passed = 1 THEN 100.0 ELSE 0.0 END), 0) AS pass_rate
      FROM results
      WHERE student_id = ?
    `, [studentId]),
    db.all(`${BASE_RESULT_SELECT} WHERE r.student_id = ? ORDER BY r.submitted_at DESC, r.id DESC LIMIT 8`, [studentId]),
    db.all(`${BASE_RESULT_SELECT} WHERE r.student_id = ? ORDER BY r.submitted_at DESC, r.id DESC LIMIT 20`, [studentId]),
    db.all(`
      SELECT e.subject,
             COUNT(*) AS attempts,
             COALESCE(AVG(r.percentage), 0) AS avg_percentage,
             COALESCE(MAX(r.percentage), 0) AS highest_percentage,
             COALESCE(SUM(CASE WHEN r.passed = 1 THEN 1 ELSE 0 END), 0) AS passed_count
      FROM results r
      JOIN exams e ON e.id = r.exam_id
      WHERE r.student_id = ?
      GROUP BY e.subject
      ORDER BY attempts DESC, e.subject ASC
      LIMIT 8
    `, [studentId]),
    db.all(`
      SELECT e.id, e.title, e.description, e.subject, e.duration_minutes,
             e.total_marks, e.passing_marks, e.is_published, e.allow_multiple_attempts,
             e.starts_at, e.ends_at, e.created_by, e.created_at,
             (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count,
             (SELECT COUNT(*) FROM results r WHERE r.exam_id = e.id) AS attempt_count,
             EXISTS(SELECT 1 FROM results r WHERE r.exam_id = e.id AND r.student_id = ?) AS already_attempted
      FROM exams e
      WHERE e.is_published = 1 AND e.starts_at IS NOT NULL
      ORDER BY e.starts_at ASC
    `, [studentId])
  ]);

  const upcomingExams = publishedRows
    .map(mapExam)
    .filter((e) => e.scheduleStatus === 'UPCOMING');
  const mappedHistory = historyRows.map(mapResult);
  const highestItem = mappedHistory.reduce(
    (best, cur) => (!best || cur.percentage > best.percentage ? cur : best),
    null
  );

  return {
    stats: {
      publishedExams: Number(statsRow.published_exams),
      totalSubmissions: Number(statsRow.total_submissions),
      distinctExamsAttempted: Number(statsRow.distinct_exams),
      passedCount: Number(statsRow.passed_count),
      failedCount: Number(statsRow.failed_count),
      averageScore: Number(statsRow.avg_score),
      averageTotalMarks: Number(statsRow.avg_total_marks),
      averagePercentage: Number(statsRow.avg_percentage),
      highestPercentage: Number(statsRow.highest_percentage),
      highestExamTitle: highestItem ? highestItem.examTitle : null,
      highestScore: highestItem ? highestItem.score : 0,
      highestTotalMarks: highestItem ? highestItem.totalMarks : 0,
      passRatePercentage: Number(statsRow.pass_rate)
    },
    subjectBreakdown: subjectRows.map((row) => ({
      subject: row.subject,
      attempts: Number(row.attempts),
      averagePercentage: Number(row.avg_percentage),
      highestPercentage: Number(row.highest_percentage),
      passedCount: Number(row.passed_count)
    })),
    upcomingExams,
    performanceHistory: mappedHistory.slice().reverse(),
    recentResults: recentRows.map(mapResult)
  };
}

async function fetchAdminOverview(db) {
  const [stats, recentRows, subjectRows, studentPerfRows, participationRows, bandRow] = await Promise.all([
    db.get(`
      SELECT
        (SELECT COUNT(*) FROM exams) AS total_exams,
        (SELECT COUNT(*) FROM exams WHERE is_published = 1) AS published_exams,
        (SELECT COUNT(*) FROM questions) AS total_questions,
        (SELECT COUNT(*) FROM users WHERE role = 'STUDENT') AS total_students,
        (SELECT COUNT(*) FROM users WHERE role = 'STUDENT' AND active = 1) AS active_students,
        (SELECT COUNT(DISTINCT r.student_id) FROM results r JOIN users u ON u.id = r.student_id WHERE u.role = 'STUDENT' AND u.active = 1) AS participating_students,
        (SELECT COUNT(*) FROM results) AS total_submissions,
        (SELECT COALESCE(SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END), 0) FROM results) AS passed_count,
        (SELECT COALESCE(SUM(CASE WHEN passed = 0 THEN 1 ELSE 0 END), 0) FROM results) AS failed_count,
        (SELECT COALESCE(AVG(score), 0) FROM results) AS avg_marks,
        (SELECT COALESCE(AVG(total_marks), 0) FROM results) AS avg_total_marks,
        (SELECT COALESCE(AVG(percentage), 0) FROM results) AS avg_percentage,
        (SELECT COALESCE(AVG(CASE WHEN passed = 1 THEN 100.0 ELSE 0.0 END), 0) FROM results) AS pass_rate
    `),
    db.all(`${BASE_RESULT_SELECT} ORDER BY r.submitted_at DESC, r.id DESC LIMIT 10`),
    db.all(`
      SELECT e.subject, COUNT(*) AS attempts, COALESCE(AVG(r.percentage), 0) AS avg_percentage,
             COALESCE(SUM(CASE WHEN r.passed = 1 THEN 1 ELSE 0 END), 0) AS passed_count
      FROM results r
      JOIN exams e ON e.id = r.exam_id
      GROUP BY e.subject
      ORDER BY attempts DESC, e.subject ASC
      LIMIT 8
    `),
    db.all(`
      SELECT u.id, u.full_name, u.usn, u.username,
             COUNT(r.id) AS attempts,
             COALESCE(AVG(r.percentage), 0) AS avg_percentage,
             COALESCE(MAX(r.percentage), 0) AS best_percentage,
             COALESCE(SUM(CASE WHEN r.passed = 1 THEN 1 ELSE 0 END), 0) AS passed_count
      FROM users u
      JOIN results r ON r.student_id = u.id
      WHERE u.role = 'STUDENT'
      GROUP BY u.id, u.full_name, u.usn, u.username
      ORDER BY avg_percentage DESC, attempts DESC
      LIMIT 8
    `),
    db.all(`
      SELECT e.id, e.title, e.subject, e.is_published,
             COUNT(DISTINCT r.student_id) AS unique_students,
             COUNT(r.id) AS total_attempts
      FROM exams e
      LEFT JOIN results r ON r.exam_id = e.id
      GROUP BY e.id, e.title, e.subject, e.is_published
      ORDER BY unique_students DESC, total_attempts DESC, e.id ASC
      LIMIT 8
    `),
    db.get(`
      SELECT
        COALESCE(SUM(CASE WHEN percentage < 40 THEN 1 ELSE 0 END), 0) AS band0_39,
        COALESCE(SUM(CASE WHEN percentage >= 40 AND percentage < 60 THEN 1 ELSE 0 END), 0) AS band40_59,
        COALESCE(SUM(CASE WHEN percentage >= 60 AND percentage < 80 THEN 1 ELSE 0 END), 0) AS band60_79,
        COALESCE(SUM(CASE WHEN percentage >= 80 THEN 1 ELSE 0 END), 0) AS band80_100
      FROM results
    `)
  ]);

  const activeStudents = Number(stats.active_students);
  const participatingStudents = Number(stats.participating_students);
  const participationRate = activeStudents > 0
    ? Math.round((participatingStudents * 1000) / activeStudents) / 10
    : 0;

  return {
    stats: {
      totalExams: Number(stats.total_exams),
      publishedExams: Number(stats.published_exams),
      totalQuestions: Number(stats.total_questions),
      totalStudents: Number(stats.total_students),
      activeStudents,
      participatingStudents,
      participationRate,
      totalSubmissions: Number(stats.total_submissions),
      passedCount: Number(stats.passed_count),
      failedCount: Number(stats.failed_count),
      averageMarks: Number(stats.avg_marks),
      averageTotalMarks: Number(stats.avg_total_marks),
      averagePercentage: Number(stats.avg_percentage),
      passRatePercentage: Number(stats.pass_rate)
    },
    scoreBands: {
      band0_39: Number(bandRow?.band0_39 ?? 0),
      band40_59: Number(bandRow?.band40_59 ?? 0),
      band60_79: Number(bandRow?.band60_79 ?? 0),
      band80_100: Number(bandRow?.band80_100 ?? 0)
    },
    studentPerformance: studentPerfRows.map((r) => ({
      id: Number(r.id),
      fullName: r.full_name,
      usn: r.usn || null,
      username: r.username,
      attempts: Number(r.attempts),
      averagePercentage: Number(r.avg_percentage),
      bestPercentage: Number(r.best_percentage),
      passedCount: Number(r.passed_count)
    })),
    examParticipation: participationRows.map((r) => ({
      id: Number(r.id),
      title: r.title,
      subject: r.subject,
      published: Number(r.is_published) === 1,
      uniqueStudents: Number(r.unique_students),
      totalAttempts: Number(r.total_attempts),
      participationRate: activeStudents > 0
        ? Math.round((Number(r.unique_students) * 1000) / activeStudents) / 10
        : 0
    })),
    subjectBreakdown: subjectRows.map((row) => ({
      subject: row.subject,
      attempts: Number(row.attempts),
      averagePercentage: Number(row.avg_percentage),
      passedCount: Number(row.passed_count)
    })),
    recentResults: recentRows.map(mapResult)
  };
}

async function handleApi(req, res) {
  try {
    const urlObj = new URL(req.url, 'http://localhost');
    const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';
    const method = (req.method || 'GET').toUpperCase();
    enforceSameOrigin(req, method);

    // Fast-path endpoints that do not require database initialization.
    if (method === 'GET' && pathname === '/api/auth/providers') {
      const google = getGoogleConfig(req);
      return sendJson(res, 200, {
        googleEnabled: google.enabled,
        redirectUri: google.redirectUri
      });
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      const cookies = parseCookies(req);
      const claims = verifySession(cookies.oes_session);
      if (claims) {
        const db = await getDb();
        await db.run('UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = ?', [claims.uid]);
      }
      clearSessionCookie(res);
      clearOAuthStateCookie(res);
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'GET' && pathname === '/api/auth/google') {
      const google = getGoogleConfig(req);
      if (!google.enabled) {
        return redirectAuthError(
          res,
          `Google Sign-In needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET configured (Redirect URI: ${google.redirectUri}).`
        );
      }
      const expectedRole = urlObj.searchParams.get('expectedRole');
      const stateToken = signOAuthState(expectedRole);
      setOAuthStateCookie(res, stateToken);

      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', google.clientId);
      authUrl.searchParams.set('redirect_uri', google.redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('state', stateToken);
      authUrl.searchParams.set('prompt', 'select_account');
      return redirectTo(res, authUrl.toString());
    }

    if (method === 'GET' && pathname === '/api/auth/me') {
      const google = getGoogleConfig(req);
      const cookies = parseCookies(req);
      if (!verifySession(cookies.oes_session)) {
        return sendJson(res, 200, { user: null, googleEnabled: google.enabled });
      }
      const db = await getDb();
      const user = await getAuthenticatedUser(req, db);
      let overview = null;
      if (user && urlObj.searchParams.get('withOverview') === '1') {
        overview = user.role === 'ADMIN'
          ? await fetchAdminOverview(db)
          : await fetchStudentOverview(db, user.id);
      }
      return sendJson(res, 200, {
        user,
        googleEnabled: google.enabled,
        ...(overview ? { overview } : {})
      });
    }

    const db = await getDb();

    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        runtime: process.env.VERCEL ? 'vercel' : 'local',
        database: db.isPostgres ? 'neon-postgres' : 'sqlite'
      });
    }

    if (method === 'GET' && pathname === '/api/auth/google/callback') {
      const google = getGoogleConfig(req);
      if (!google.enabled) {
        return redirectAuthError(res, 'Google Sign-In is not configured on this server.');
      }
      const oauthErr = urlObj.searchParams.get('error');
      if (oauthErr) {
        return redirectAuthError(res, `Google sign-in cancelled or failed (${oauthErr}).`);
      }

      const code = urlObj.searchParams.get('code');
      const state = urlObj.searchParams.get('state');
      const cookies = parseCookies(req);
      const cookieState = cookies.oes_oauth_state;
      const stateClaims = verifyOAuthState(state);

      if (!code || !state || !cookieState || state !== cookieState || !stateClaims) {
        return redirectAuthError(res, 'Invalid or expired Google sign-in session. Please try again.');
      }

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: google.clientId,
          client_secret: google.clientSecret,
          redirect_uri: google.redirectUri,
          grant_type: 'authorization_code'
        }).toString()
      });
      const tokenJson = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenJson.access_token) {
        return redirectAuthError(res, tokenJson.error_description || 'Failed to exchange Google authorization code.');
      }

      const userinfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` }
      });
      const profile = await userinfoRes.json().catch(() => ({}));
      if (!userinfoRes.ok || !profile.email || profile.email_verified !== true) {
        return redirectAuthError(res, 'Google account email could not be verified.');
      }

      const cleanEmail = validateEmail(profile.email);
      const isAdminEmail = isAuthorizedAdminEmail(cleanEmail);
      const expectedRole = stateClaims.expectedRole;

      let userRow = await db.get(
        `SELECT ${USER_PUBLIC_COLS}, password_hash FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`,
        [cleanEmail]
      );

      if (userRow) {
        if (Number(userRow.active) !== 1) {
          return redirectAuthError(res, 'Your account is deactivated. Please contact an administrator.');
        }
        if (isAdminEmail && userRow.role !== 'ADMIN') {
          await db.run("UPDATE users SET role = 'ADMIN' WHERE id = ?", [userRow.id]);
          userRow = await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [userRow.id]);
        } else if (!isAdminEmail && userRow.role === 'ADMIN') {
          return redirectAuthError(res, 'Access denied: Only authorized administration emails can access the Administrator Console.');
        }
      } else {
        const displayName = (typeof profile.name === 'string' && profile.name.trim().length >= 2)
          ? profile.name.trim().slice(0, 80)
          : cleanEmail.split('@')[0];
        const username = await generateUniqueUsernameFromEmail(db, cleanEmail);
        const randomHash = await hashPasswordAsync(crypto.randomBytes(24).toString('base64url'));
        const role = isAdminEmail ? 'ADMIN' : 'STUDENT';
        const now = new Date().toISOString().slice(0, 19);
        const newId = await db.insert(
          'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, token_version, needs_password_setup, created_at) VALUES (?, ?, NULL, ?, ?, ?, 1, 1, 1, ?)',
          [displayName, username, cleanEmail, randomHash, role, now]
        );
        userRow = await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [newId]);
      }

      const user = sanitizeUser(userRow);
      if (expectedRole && user.role !== expectedRole) {
        const displayActual = user.role === 'ADMIN' ? 'Administrator' : 'Student';
        const displayExpected = expectedRole === 'ADMIN' ? 'Administrator' : 'Student';
        return redirectAuthError(
          res,
          `Access denied: Google account '${user.email}' is ${displayActual}, not ${displayExpected}.`
        );
      }

      clearOAuthStateCookie(res);
      setSessionCookie(res, signSession(user));
      return redirectTo(res, '/');
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      const clientIp = getClientIp(req);
      const body = await readJsonBody(req);
      const cleanId = requireNonBlank(body.identifier, 'Username, Email, or USN', 2, 100);
      if (typeof body.password !== 'string' || !body.password) {
        throw new HttpError(400, 'Password is required.');
      }
      checkRateLimit(`login:${clientIp}`, 20, 5 * 60 * 1000);
      checkRateLimit(`login:${clientIp}:${cleanId.toLowerCase()}`, 10, 5 * 60 * 1000);

      const userRow = await db.get(
        `SELECT ${USER_PUBLIC_COLS}, password_hash FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) OR LOWER(usn) = LOWER(?) LIMIT 1`,
        [cleanId, cleanId, cleanId]
      );

      if (!userRow || !(await verifyPasswordAsync(body.password, userRow.password_hash))) {
        throw new HttpError(401, 'Invalid username/email/USN or password.');
      }
      if (Number(userRow.active) !== 1) {
        throw new HttpError(403, 'Your account is deactivated. Please contact an administrator.');
      }
      if (userRow.role === 'ADMIN' && !isAuthorizedAdminEmail(userRow.email)) {
        throw new HttpError(403, 'Access denied: Only authorized administration emails can access the Administrator Console.');
      }
      if (body.expectedRole && ['ADMIN', 'STUDENT'].includes(body.expectedRole) && userRow.role !== body.expectedRole) {
        const displayActual = userRow.role === 'ADMIN' ? 'Administrator' : 'Student';
        const displayExpected = body.expectedRole === 'ADMIN' ? 'Administrator' : 'Student';
        throw new HttpError(403, `Access denied: Account '${userRow.username}' is registered as ${displayActual}, not ${displayExpected}.`);
      }

      const user = sanitizeUser(userRow);
      setSessionCookie(res, signSession(user));
      const overview = body.withOverview
        ? (user.role === 'ADMIN' ? await fetchAdminOverview(db) : await fetchStudentOverview(db, user.id))
        : null;
      return sendJson(res, 200, { user, ...(overview ? { overview } : {}) });
    }

    if (method === 'POST' && pathname === '/api/auth/register') {
      checkRateLimit(`register:${getClientIp(req)}`, 10, 10 * 60 * 1000);
      const body = await readJsonBody(req);
      const cleanName = requireNonBlank(body.fullName, 'Full Name', 2, 80);
      const cleanUsn = validateUsn(body.usn);
      const cleanEmail = validateEmail(body.email);
      if (isAuthorizedAdminEmail(cleanEmail)) {
        throw new HttpError(400, `Email '${cleanEmail}' is reserved for Administration. Please sign in as Administrator.`);
      }
      const cleanUsername = (typeof body.username === 'string' && body.username.trim())
        ? validateUsername(body.username)
        : await generateUniqueUsernameFromEmail(db, cleanEmail);
      validatePassword(body.password, body.confirmPassword);

      if (await db.get('SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [cleanUsername])) {
        throw new HttpError(400, `Username '${cleanUsername}' is already taken.`);
      }
      if (await db.get('SELECT 1 FROM users WHERE LOWER(usn) = LOWER(?) LIMIT 1', [cleanUsn])) {
        throw new HttpError(400, `USN '${cleanUsn}' is already registered.`);
      }
      if (await db.get('SELECT 1 FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [cleanEmail])) {
        throw new HttpError(400, `Email '${cleanEmail}' is already registered.`);
      }

      const now = new Date().toISOString().slice(0, 19);
      const hash = await hashPasswordAsync(body.password);
      const newId = await db.insert(
        'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, token_version, needs_password_setup, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, 0, ?)',
        [cleanName, cleanUsername, cleanUsn, cleanEmail, hash, 'STUDENT', now]
      );

      const created = sanitizeUser(
        await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [newId])
      );
      return sendJson(res, 201, { user: created });
    }

    if (method === 'PUT' && pathname === '/api/profile') {
      const current = await requireUser(req, db);
      const body = await readJsonBody(req);
      const cleanName = requireNonBlank(body.fullName, 'Full Name', 2, 80);
      const cleanEmail = validateEmail(body.email);
      const cleanUsn = validateOptionalUsn(body.usn);

      if (current.role === 'ADMIN' && !isAuthorizedAdminEmail(cleanEmail)) {
        throw new HttpError(400, 'Administration accounts must keep an authorized administration email.');
      }
      if (current.role === 'STUDENT' && isAuthorizedAdminEmail(cleanEmail)) {
        throw new HttpError(400, `Email '${cleanEmail}' is reserved for Administration.`);
      }
      if (await db.get('SELECT 1 FROM users WHERE LOWER(email) = LOWER(?) AND id <> ? LIMIT 1', [cleanEmail, current.id])) {
        throw new HttpError(400, `Email '${cleanEmail}' is already registered to another account.`);
      }
      if (cleanUsn && await db.get('SELECT 1 FROM users WHERE LOWER(usn) = LOWER(?) AND id <> ? LIMIT 1', [cleanUsn, current.id])) {
        throw new HttpError(400, `USN '${cleanUsn}' is already registered to another account.`);
      }

      await db.run('UPDATE users SET full_name = ?, email = ?, usn = ? WHERE id = ?', [cleanName, cleanEmail, cleanUsn, current.id]);
      const updated = sanitizeUser(
        await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [current.id])
      );
      setSessionCookie(res, signSession(updated));
      return sendJson(res, 200, { user: updated });
    }

    if (method === 'PUT' && pathname === '/api/profile/password') {
      const current = await requireUser(req, db);
      const body = await readJsonBody(req);
      validatePassword(body.newPassword, body.confirmNewPassword);
      const row = await db.get('SELECT password_hash, needs_password_setup FROM users WHERE id = ?', [current.id]);
      if (!row) {
        throw new HttpError(404, 'Account not found.');
      }
      if (Number(row.needs_password_setup ?? 0) !== 1) {
        if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
          throw new HttpError(400, 'Current password is required.');
        }
        if (!(await verifyPasswordAsync(body.currentPassword, row.password_hash))) {
          throw new HttpError(400, 'Current password is incorrect.');
        }
      }
      const nextHash = await hashPasswordAsync(body.newPassword);
      await db.run(
        'UPDATE users SET password_hash = ?, needs_password_setup = 0, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
        [nextHash, current.id]
      );
      const updated = sanitizeUser(
        await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [current.id])
      );
      setSessionCookie(res, signSession(updated));
      return sendJson(res, 200, { ok: true, user: updated });
    }

    // Student Dashboard & Exams
    if (method === 'GET' && pathname === '/api/overview/student') {
      const student = await requireStudent(req, db);
      return sendJson(res, 200, await fetchStudentOverview(db, student.id));
    }

    if (method === 'GET' && pathname === '/api/exams/available') {
      const student = await requireStudent(req, db);
      const rows = await db.all(`
        SELECT e.id, e.title, e.description, e.subject, e.duration_minutes,
               e.total_marks, e.passing_marks, e.is_published, e.allow_multiple_attempts,
               e.starts_at, e.ends_at, e.created_by, e.created_at,
               (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count,
               (SELECT COUNT(*) FROM results r WHERE r.exam_id = e.id) AS attempt_count,
               EXISTS(SELECT 1 FROM results r WHERE r.exam_id = e.id AND r.student_id = ?) AS already_attempted
        FROM exams e
        WHERE e.is_published = 1
        ORDER BY e.title ASC
      `, [student.id]);
      return sendJson(res, 200, { exams: rows.map(mapExam) });
    }

    let match = pathname.match(/^\/api\/exams\/(\d+)\/start$/);
    if (method === 'POST' && match) {
      const student = await requireStudent(req, db);
      const examId = Number(match[1]);
      const examRow = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]);
      if (!examRow) throw new HttpError(404, 'Examination not found.');
      if (Number(examRow.is_published) !== 1) throw new HttpError(400, 'This examination is currently inactive and cannot be started.');
      const schedStatus = getScheduleStatus(examRow.starts_at, examRow.ends_at);
      if (schedStatus === 'UPCOMING') {
        throw new HttpError(400, `This examination is upcoming and opens at ${examRow.starts_at}.`);
      }
      if (schedStatus === 'CLOSED') {
        throw new HttpError(400, `This examination closed at ${examRow.ends_at}.`);
      }
      if (Number(examRow.question_count) <= 0) throw new HttpError(400, 'This examination currently has no questions.');
      const allowMulti = Number(examRow.allow_multiple_attempts) === 1;
      if (!allowMulti) {
        const attempted = await db.get('SELECT 1 FROM results WHERE student_id = ? AND exam_id = ? LIMIT 1', [student.id, examId]);
        if (attempted) {
          throw new HttpError(400, 'This examination allows only one attempt, and you have already completed it.');
        }
      }

      const [questionsRows, activeAttempt] = await Promise.all([
        db.all(
          'SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, marks, created_at FROM questions WHERE exam_id = ? ORDER BY id ASC',
          [examId]
        ),
        db.get(
          'SELECT id, started_at, expires_at, answers_json, flags_json FROM exam_attempts WHERE exam_id = ? AND student_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1',
          [examId, student.id]
        )
      ]);
      const questions = questionsRows.map((q) => mapQuestion(q, false));
      const nowMs = Date.now();
      const durationSec = Number(examRow.duration_minutes) * 60;

      let attemptPayload;
      if (activeAttempt) {
        const expiresMs = Date.parse(activeAttempt.expires_at);
        const remSec = Number.isFinite(expiresMs) ? Math.max(0, Math.floor((expiresMs - nowMs) / 1000)) : durationSec;
        if (remSec > 0 || !allowMulti) {
          attemptPayload = {
            id: Number(activeAttempt.id),
            startedAt: activeAttempt.started_at,
            expiresAt: activeAttempt.expires_at,
            remainingSeconds: remSec,
            answers: sanitizeAnswerMap(safeJsonParse(activeAttempt.answers_json, {})),
            flagged: sanitizeFlagList(safeJsonParse(activeAttempt.flags_json, [])),
            resumed: true
          };
        } else {
          await db.run('UPDATE exam_attempts SET submitted_at = ? WHERE id = ?', [activeAttempt.expires_at, activeAttempt.id]);
        }
      }

      if (!attemptPayload) {
        const startedIso = new Date(nowMs).toISOString();
        let rawExpMs = nowMs + durationSec * 1000;
        if (examRow.ends_at) {
          const endMs = Date.parse(examRow.ends_at.endsWith('Z') ? examRow.ends_at : `${examRow.ends_at}Z`);
          if (Number.isFinite(endMs) && endMs > nowMs) {
            rawExpMs = Math.min(rawExpMs, endMs);
          }
        }
        const expiresIso = new Date(rawExpMs).toISOString();
        const remSec = Math.max(0, Math.floor((rawExpMs - nowMs) / 1000));
        const attId = await db.insert(
          'INSERT INTO exam_attempts (exam_id, student_id, started_at, expires_at, answers_json, flags_json, submitted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
          [examId, student.id, startedIso, expiresIso, '{}', '[]']
        );
        attemptPayload = {
          id: attId,
          startedAt: startedIso,
          expiresAt: expiresIso,
          remainingSeconds: remSec,
          answers: {},
          flagged: [],
          resumed: false
        };
      }

      return sendJson(res, 200, { exam: mapExam(examRow), questions, attempt: attemptPayload });
    }

    match = pathname.match(/^\/api\/exams\/(\d+)\/progress$/);
    if ((method === 'PUT' || method === 'POST') && match) {
      const student = await requireStudent(req, db);
      const examId = Number(match[1]);
      const body = await readJsonBody(req);
      const activeAttempt = await db.get(
        'SELECT id, expires_at FROM exam_attempts WHERE exam_id = ? AND student_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1',
        [examId, student.id]
      );
      if (!activeAttempt) {
        return sendJson(res, 200, { ok: false, remainingSeconds: 0 });
      }
      const answers = sanitizeAnswerMap(body.answers);
      const flagged = sanitizeFlagList(body.flagged);
      await db.run(
        'UPDATE exam_attempts SET answers_json = ?, flags_json = ? WHERE id = ? AND student_id = ? AND submitted_at IS NULL',
        [JSON.stringify(answers), JSON.stringify(flagged), activeAttempt.id, student.id]
      );
      const expiresMs = Date.parse(activeAttempt.expires_at);
      const remainingSeconds = Number.isFinite(expiresMs) ? Math.max(0, Math.floor((expiresMs - Date.now()) / 1000)) : 0;
      const expired = remainingSeconds <= 0;
      return sendJson(res, 200, { ok: true, expired, remainingSeconds });
    }

    match = pathname.match(/^\/api\/exams\/(\d+)\/submit$/);
    if (method === 'POST' && match) {
      const student = await requireStudent(req, db);
      const examId = Number(match[1]);
      const body = await readJsonBody(req);
      const hasClientAnswers = body.answers !== undefined && body.answers !== null && typeof body.answers === 'object';

      const [examRow, activeAttempt] = await Promise.all([
        db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]),
        db.get(
          'SELECT id, started_at, expires_at, answers_json FROM exam_attempts WHERE exam_id = ? AND student_id = ? AND submitted_at IS NULL ORDER BY id DESC LIMIT 1',
          [examId, student.id]
        )
      ]);
      if (!examRow) throw new HttpError(404, 'Examination not found.');
      if (Number(examRow.is_published) !== 1) throw new HttpError(400, 'Cannot submit an inactive examination.');
      if (getScheduleStatus(examRow.starts_at, examRow.ends_at) === 'UPCOMING') {
        throw new HttpError(400, 'Cannot submit an examination before its scheduled start window.');
      }
      if (Number(examRow.allow_multiple_attempts) !== 1) {
        const attempted = await db.get('SELECT 1 FROM results WHERE student_id = ? AND exam_id = ? LIMIT 1', [student.id, examId]);
        if (attempted) {
          throw new HttpError(400, 'Duplicate attempt blocked: this examination allows only one attempt.');
        }
      }

      const savedAttemptAnswers = activeAttempt ? sanitizeAnswerMap(safeJsonParse(activeAttempt.answers_json, {})) : {};
      const selectedMap = hasClientAnswers ? sanitizeAnswerMap(body.answers) : savedAttemptAnswers;

      const questions = await db.all(
        'SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at FROM questions WHERE exam_id = ? ORDER BY id ASC',
        [examId]
      );
      if (questions.length === 0) {
        throw new HttpError(400, 'Cannot submit an exam with no questions.');
      }

      const maxDurationSec = Number(examRow.duration_minutes) * 60;
      const clientElapsed = Math.max(0, Number.parseInt(body.timeTakenSeconds ?? 0, 10) || 0);
      let timeTakenSeconds = Math.min(maxDurationSec, clientElapsed);
      if (activeAttempt) {
        const startMs = Date.parse(activeAttempt.started_at);
        if (Number.isFinite(startMs)) {
          const serverElapsed = Math.max(0, Math.round((Date.now() - startMs) / 1000));
          timeTakenSeconds = Math.min(maxDurationSec, serverElapsed);
        }
      }

      let score = 0;
      let totalMarks = 0;
      let correctCount = 0;
      let wrongCount = 0;
      let unansweredCount = 0;

      const evaluated = questions.map((q) => {
        const qMarks = Number(q.marks);
        totalMarks += qMarks;
        const sel = selectedMap[String(q.id)] || null;
        if (!sel) {
          unansweredCount += 1;
          return { questionId: Number(q.id), selectedOption: null, isCorrect: false };
        }
        const isCorrect = sel === q.correct_option;
        if (isCorrect) {
          correctCount += 1;
          score += qMarks;
        } else {
          wrongCount += 1;
        }
        return { questionId: Number(q.id), selectedOption: sel, isCorrect };
      });

      const percentage = totalMarks > 0 ? Math.round((score * 10000.0) / totalMarks) / 100.0 : 0.0;
      const passingMarksSnapshot = Number(examRow.passing_marks);
      const passed = score >= passingMarksSnapshot;
      const submittedAt = new Date().toISOString().slice(0, 19);

      const resultId = await db.submitExamAtomic({
        examId,
        studentId: student.id,
        score,
        totalMarks,
        passingMarks: passingMarksSnapshot,
        percentage,
        correctCount,
        wrongCount,
        unansweredCount,
        passed,
        timeTakenSeconds,
        submittedAt,
        attemptId: activeAttempt ? Number(activeAttempt.id) : null,
        evaluated
      });

      if (!resultId) {
        throw new HttpError(400, 'Duplicate attempt blocked: this examination allows only one attempt.');
      }

      const savedResult = mapResult(await db.get(`${BASE_RESULT_SELECT} WHERE r.id = ?`, [resultId]));
      return sendJson(res, 201, { result: savedResult });
    }

    if (method === 'GET' && pathname === '/api/results/mine') {
      const student = await requireStudent(req, db);
      const rows = await db.all(`${BASE_RESULT_SELECT} WHERE r.student_id = ? ORDER BY r.submitted_at DESC, r.id DESC`, [student.id]);
      return sendJson(res, 200, { results: rows.map(mapResult) });
    }

    match = pathname.match(/^\/api\/results\/(\d+)\/answers$/);
    if (method === 'GET' && match) {
      const user = await requireUser(req, db);
      const resultId = Number(match[1]);
      const resultRow = await db.get(`${BASE_RESULT_SELECT} WHERE r.id = ?`, [resultId]);
      if (!resultRow) throw new HttpError(404, 'Result record not found.');
      if (user.role === 'STUDENT' && Number(resultRow.student_id) !== user.id) {
        throw new HttpError(403, 'Access denied: Students can only access their own records.');
      }

      const answers = (await db.all(`
        SELECT sa.id, sa.result_id, sa.question_id, sa.selected_option, sa.is_correct,
               q.exam_id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
               q.correct_option, q.marks, q.explanation, q.created_at
        FROM student_answers sa
        JOIN questions q ON q.id = sa.question_id
        WHERE sa.result_id = ?
        ORDER BY q.id ASC
      `, [resultId])).map((row) => ({
        id: Number(row.id),
        resultId: Number(row.result_id),
        questionId: Number(row.question_id),
        selectedOption: row.selected_option,
        correct: Number(row.is_correct) === 1,
        question: mapQuestion(row, true)
      }));

      return sendJson(res, 200, { result: mapResult(resultRow), answers });
    }

    // Mind Arena — Brain Training Zone Endpoints
    if (method === 'GET' && pathname === '/api/arena/dashboard') {
      const student = await requireStudent(req, db);
      return sendJson(res, 200, await fetchStudentArenaDashboard(db, student.id));
    }

    if (method === 'POST' && pathname === '/api/arena/session/start') {
      const student = await requireStudent(req, db);
      const body = await readJsonBody(req);
      const isDaily = Boolean(body.isDailyChallenge);
      const today = getTodayIsoDate();
      const daily = getDailyChallenge(today);

      const gameId = isDaily ? daily.gameId : String(body.gameId || '').trim().toLowerCase();
      if (!ARENA_GAME_MAP.has(gameId)) {
        throw new HttpError(400, 'Unknown Mind Arena game selected.');
      }
      const rawDiff = isDaily ? daily.difficulty : String(body.difficulty || 'EASY').trim().toUpperCase();
      const difficulty = DIFFICULTIES.includes(rawDiff) ? rawDiff : 'EASY';
      const gridSize = gameId === 'sudoku' && Number(body.gridSize) === 6 ? 6 : 4;

      const rawSeed = crypto.randomBytes(12).toString('hex');
      const seed = gameId === 'sudoku' ? `${rawSeed}:${gridSize}:${difficulty}` : `${rawSeed}:${difficulty}`;
      const nowMs = Date.now();
      const startedAt = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + 30 * 60 * 1000).toISOString();

      const sessionId = await db.insert(
        'INSERT INTO arena_sessions (student_id, game_id, difficulty, is_daily_challenge, challenge_date, seed, started_at, expires_at, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)',
        [student.id, gameId, difficulty, isDaily ? 1 : 0, isDaily ? today : null, seed, startedAt, expiresAt]
      );

      const sessionObj = {
        id: sessionId,
        student_id: student.id,
        game_id: gameId,
        difficulty,
        is_daily_challenge: isDaily ? 1 : 0,
        challenge_date: isDaily ? today : null,
        seed,
        started_at: startedAt,
        expires_at: expiresAt
      };
      const challenge = buildClientChallenge(sessionObj);

      return sendJson(res, 201, {
        session: {
          id: sessionId,
          gameId,
          difficulty,
          gridSize: gameId === 'sudoku' ? gridSize : undefined,
          isDailyChallenge: isDaily,
          challengeDate: isDaily ? today : null,
          startedAt,
          expiresAt
        },
        challenge
      });
    }

    match = pathname.match(/^\/api\/arena\/session\/(\d+)\/check-item$/);
    if (method === 'POST' && match) {
      const student = await requireStudent(req, db);
      const sessionId = Number(match[1]);
      const session = await db.get('SELECT * FROM arena_sessions WHERE id = ? AND student_id = ?', [sessionId, student.id]);
      if (!session) throw new HttpError(404, 'Game session not found.');
      if (session.submitted_at) throw new HttpError(400, 'This game session has already been completed.');

      const body = await readJsonBody(req);
      const checked = checkSingleArenaItem(session, body.index, body.answer);
      if (!checked) throw new HttpError(400, 'Item check not available for this question.');
      return sendJson(res, 200, checked);
    }

    match = pathname.match(/^\/api\/arena\/session\/(\d+)\/submit$/);
    if (method === 'POST' && match) {
      const student = await requireStudent(req, db);
      const sessionId = Number(match[1]);
      const session = await db.get('SELECT * FROM arena_sessions WHERE id = ? AND student_id = ?', [sessionId, student.id]);
      if (!session) throw new HttpError(404, 'Game session not found.');
      if (session.submitted_at) throw new HttpError(400, 'Duplicate submission blocked: game session already recorded.');

      const nowMs = Date.now();
      const expiresMs = Date.parse(session.expires_at);
      if (Number.isFinite(expiresMs) && nowMs > expiresMs + 30000) {
        throw new HttpError(400, 'This game session has expired.');
      }

      const body = await readJsonBody(req);
      const startedMs = Date.parse(session.started_at);
      const serverElapsed = Number.isFinite(startedMs) ? Math.max(1, Math.round((nowMs - startedMs) / 1000)) : 5;
      const clientElapsed = Number.parseInt(body.elapsedSeconds ?? serverElapsed, 10);
      const elapsedSeconds = Number.isFinite(clientElapsed) && clientElapsed > 0
        ? Math.min(serverElapsed + 2, clientElapsed)
        : serverElapsed;

      const graded = gradeArenaSubmission(session, body, elapsedSeconds);
      const today = getTodayIsoDate();
      const playedAt = new Date(nowMs).toISOString().slice(0, 19);

      // Guard double submit cleanly before inserting score
      const existingScore = await db.get('SELECT id FROM arena_scores WHERE session_id = ?', [sessionId]);
      if (existingScore) {
        throw new HttpError(400, 'Duplicate submission blocked: game session already recorded.');
      }

      let dailyBonusAwarded = 0;
      if (Number(session.is_daily_challenge) === 1 && graded.completed && session.challenge_date) {
        const alreadyDaily = await db.get(
          'SELECT 1 FROM arena_scores WHERE student_id = ? AND is_daily_challenge = 1 AND challenge_date = ? AND completed = 1 LIMIT 1',
          [student.id, session.challenge_date]
        );
        if (!alreadyDaily) {
          dailyBonusAwarded = 50;
        }
      }
      const totalXpThisRun = graded.xpEarned + dailyBonusAwarded;

      await db.run('UPDATE arena_sessions SET submitted_at = ? WHERE id = ? AND submitted_at IS NULL', [playedAt, sessionId]);
      await db.insert(
        `INSERT INTO arena_scores (
          session_id, student_id, game_id, difficulty, is_daily_challenge, challenge_date,
          completed, correct_count, total_items, mistakes, time_taken_seconds, score, xp_earned, details_json, played_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sessionId,
          student.id,
          session.game_id,
          session.difficulty,
          Number(session.is_daily_challenge) === 1 ? 1 : 0,
          session.challenge_date || null,
          graded.completed ? 1 : 0,
          graded.correctCount,
          graded.totalItems,
          graded.mistakes,
          graded.timeTakenSeconds,
          graded.score,
          totalXpThisRun,
          JSON.stringify({
            feedback: graded.feedback,
            avgReactionMs: graded.avgReactionMs || null,
            maxTile: graded.maxTile || null
          }),
          playedAt
        ]
      );

      const [prevProfile, distinctRow] = await Promise.all([
        db.get('SELECT student_id, total_xp, current_streak, longest_streak, last_play_date, badges_json FROM arena_profiles WHERE student_id = ?', [student.id]),
        db.get('SELECT COUNT(DISTINCT game_id) AS cnt FROM arena_scores WHERE student_id = ? AND completed = 1', [student.id])
      ]);

      let existingBadges = [];
      if (prevProfile?.badges_json) {
        try { existingBadges = JSON.parse(prevProfile.badges_json); } catch { existingBadges = []; }
      }
      const nextTotalXp = Number(prevProfile?.total_xp || 0) + totalXpThisRun;
      const { nextStreak, nextLongest } = computeNextStreak(
        prevProfile?.last_play_date || null,
        prevProfile?.current_streak || 0,
        prevProfile?.longest_streak || 0,
        today
      );
      const { badges, newlyUnlocked } = evaluateBadges(existingBadges, {
        totalXp: nextTotalXp,
        currentStreak: nextStreak,
        playedGamesCount: Number(distinctRow?.cnt || 0),
        lastPlayResult: graded,
        gameId: session.game_id
      });

      if (prevProfile) {
        await db.run(
          'UPDATE arena_profiles SET total_xp = ?, current_streak = ?, longest_streak = ?, last_play_date = ?, badges_json = ?, updated_at = ? WHERE student_id = ?',
          [nextTotalXp, nextStreak, nextLongest, today, JSON.stringify(badges), playedAt, student.id]
        );
      } else {
        await db.insert(
          'INSERT INTO arena_profiles (student_id, total_xp, current_streak, longest_streak, last_play_date, badges_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [student.id, nextTotalXp, nextStreak, nextLongest, today, JSON.stringify(badges), playedAt]
        );
      }

      const unlockedDetails = newlyUnlocked.map((id) => ARENA_BADGES.find((b) => b.id === id)).filter(Boolean);
      return sendJson(res, 201, {
        result: { ...graded, xpEarned: totalXpThisRun, dailyBonusAwarded },
        profile: {
          totalXp: nextTotalXp,
          currentStreak: nextStreak,
          longestStreak: nextLongest,
          badges,
          newlyUnlockedBadges: unlockedDetails
        }
      });
    }

    if (method === 'GET' && pathname === '/api/admin/arena/overview') {
      await requireAdmin(req, db);
      return sendJson(res, 200, await fetchAdminArenaAnalytics(db));
    }

    // Admin Endpoints
    if (method === 'GET' && pathname === '/api/admin/overview') {
      await requireAdmin(req, db);
      return sendJson(res, 200, await fetchAdminOverview(db));
    }

    if (method === 'GET' && pathname === '/api/admin/exams') {
      await requireAdmin(req, db);
      const exams = (await db.all(`${BASE_EXAM_SELECT} ORDER BY e.created_at DESC, e.id DESC`)).map(mapExam);
      return sendJson(res, 200, { exams });
    }

    if (method === 'POST' && pathname === '/api/admin/exams') {
      const admin = await requireAdmin(req, db);
      const body = await readJsonBody(req);
      const title = requireNonBlank(body.title, 'Exam Title', 3, 120);
      const subject = requireNonBlank(body.subject, 'Subject', 2, 80);
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      if (description.length > 500) throw new HttpError(400, 'Description must not exceed 500 characters.');
      const durationMinutes = validateInt(body.durationMinutes, 'Duration', 1, 300);
      const totalMarks = body.totalMarks !== undefined ? validateInt(body.totalMarks, 'Total Marks', 0, 10000) : 0;
      const passingMarks = validateInt(body.passingMarks, 'Passing Marks', 0, 10000);
      const startsAt = parseOptionalDatetime(body.startsAt, 'Scheduled Start Time');
      const endsAt = parseOptionalDatetime(body.endsAt, 'Scheduled End Time');
      if (startsAt && endsAt && Date.parse(`${startsAt}Z`) >= Date.parse(`${endsAt}Z`)) {
        throw new HttpError(400, 'Scheduled start time must be earlier than end time.');
      }
      if (totalMarks > 0 && passingMarks > totalMarks) {
        throw new HttpError(400, `Passing marks (${passingMarks}) cannot exceed total marks (${totalMarks}).`);
      }
      if (body.published) {
        throw new HttpError(400, 'New exams start as Draft. Add at least one question before publishing.');
      }

      const now = new Date().toISOString().slice(0, 19);
      const allowMultiple = body.allowMultipleAttempts !== false ? 1 : 0;
      const newId = await db.insert(
        'INSERT INTO exams (title, description, subject, duration_minutes, total_marks, passing_marks, is_published, allow_multiple_attempts, starts_at, ends_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)',
        [title, description, subject, durationMinutes, totalMarks, passingMarks, allowMultiple, startsAt, endsAt, admin.id, now]
      );
      const exam = mapExam(await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [newId]));
      return sendJson(res, 201, { exam });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)$/);
    if (method === 'PUT' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const latest = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]);
      if (!latest) throw new HttpError(404, 'Exam no longer exists.');

      const body = await readJsonBody(req);
      const title = requireNonBlank(body.title, 'Exam Title', 3, 120);
      const subject = requireNonBlank(body.subject, 'Subject', 2, 80);
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      if (description.length > 500) throw new HttpError(400, 'Description must not exceed 500 characters.');
      const durationMinutes = validateInt(body.durationMinutes, 'Duration', 1, 300);
      const hasQuestions = Number(latest.question_count) > 0;
      const totalMarks = hasQuestions
        ? Number(latest.total_marks)
        : (body.totalMarks !== undefined ? validateInt(body.totalMarks, 'Total Marks', 0, 10000) : Number(latest.total_marks));
      const passingMarks = validateInt(body.passingMarks, 'Passing Marks', 0, 10000);
      const published = Boolean(body.published);
      const allowMultiple = body.allowMultipleAttempts !== false ? 1 : 0;
      const startsAt = body.startsAt !== undefined ? parseOptionalDatetime(body.startsAt, 'Scheduled Start Time') : (latest.starts_at || null);
      const endsAt = body.endsAt !== undefined ? parseOptionalDatetime(body.endsAt, 'Scheduled End Time') : (latest.ends_at || null);
      if (startsAt && endsAt && Date.parse(`${startsAt}Z`) >= Date.parse(`${endsAt}Z`)) {
        throw new HttpError(400, 'Scheduled start time must be earlier than end time.');
      }

      if (published && !hasQuestions) {
        throw new HttpError(400, 'Cannot publish an exam with zero questions.');
      }
      if (totalMarks > 0 && passingMarks > totalMarks) {
        throw new HttpError(400, `Passing marks (${passingMarks}) cannot exceed total marks (${totalMarks}).`);
      }

      await db.run(
        'UPDATE exams SET title = ?, description = ?, subject = ?, duration_minutes = ?, total_marks = ?, passing_marks = ?, is_published = ?, allow_multiple_attempts = ?, starts_at = ?, ends_at = ? WHERE id = ?',
        [title, description, subject, durationMinutes, totalMarks, passingMarks, published ? 1 : 0, allowMultiple, startsAt, endsAt, examId]
      );

      const updated = mapExam(await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]));
      return sendJson(res, 200, { exam: updated });
    }

    if (method === 'DELETE' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const existingExam = await db.get('SELECT id FROM exams WHERE id = ?', [examId]);
      if (!existingExam) throw new HttpError(404, 'Exam not found.');
      await db.run('DELETE FROM exams WHERE id = ?', [examId]);
      return sendJson(res, 200, { ok: true });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)\/marks$/);
    if (method === 'PUT' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const latest = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]);
      if (!latest) throw new HttpError(404, 'Exam not found.');

      const body = await readJsonBody(req);
      const durationMinutes = body.durationMinutes !== undefined
        ? validateInt(body.durationMinutes, 'Duration', 1, 300)
        : Number(latest.duration_minutes);
      const passingMarks = validateInt(body.passingMarks, 'Passing Marks', 0, 10000);
      const qCount = Number(latest.question_count);

      let nextTotalMarks = Number(latest.total_marks);
      if (body.marksPerQuestion !== undefined && body.marksPerQuestion !== null && String(body.marksPerQuestion).trim() !== '') {
        const marksPerQ = validateInt(body.marksPerQuestion, 'Marks per Question', 1, 100);
        if (qCount > 0) {
          nextTotalMarks = qCount * marksPerQ;
          if (passingMarks > nextTotalMarks) {
            throw new HttpError(400, `Passing marks (${passingMarks}) cannot exceed new total marks (${nextTotalMarks}).`);
          }
          await db.run('UPDATE questions SET marks = ? WHERE exam_id = ?', [marksPerQ, examId]);
        }
      } else if (qCount === 0 && body.totalMarks !== undefined) {
        nextTotalMarks = validateInt(body.totalMarks, 'Total Marks', 0, 10000);
      }

      if (nextTotalMarks > 0 && passingMarks > nextTotalMarks) {
        throw new HttpError(400, `Passing marks (${passingMarks}) cannot exceed total marks (${nextTotalMarks}).`);
      }

      await db.run(
        'UPDATE exams SET duration_minutes = ?, total_marks = ?, passing_marks = ? WHERE id = ?',
        [durationMinutes, nextTotalMarks, passingMarks, examId]
      );
      const updated = mapExam(await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]));
      return sendJson(res, 200, { exam: updated });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)\/participation$/);
    if (method === 'GET' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const examRow = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]);
      if (!examRow) throw new HttpError(404, 'Exam not found.');

      const [students, resultAggs] = await Promise.all([
        db.all(`SELECT id, full_name, username, usn, email, active FROM users WHERE role = 'STUDENT' AND active = 1 ORDER BY full_name ASC`),
        db.all(`
          SELECT r.student_id,
                 COUNT(*) AS attempts,
                 MAX(r.score) AS best_score,
                 MAX(r.percentage) AS best_percentage,
                 MAX(r.passed) AS passed_any,
                 MAX(r.submitted_at) AS last_submitted_at
          FROM results r
          WHERE r.exam_id = ?
          GROUP BY r.student_id
        `, [examId])
      ]);

      const aggByStudent = new Map(resultAggs.map((a) => [Number(a.student_id), a]));
      const participants = [];
      const nonParticipants = [];
      for (const s of students) {
        const sId = Number(s.id);
        const agg = aggByStudent.get(sId);
        if (agg) {
          participants.push({
            id: sId,
            fullName: s.full_name,
            username: s.username,
            usn: s.usn || null,
            email: s.email,
            attempts: Number(agg.attempts),
            bestScore: Number(agg.best_score),
            bestPercentage: Number(agg.best_percentage),
            passed: Number(agg.passed_any) === 1,
            lastSubmittedAt: agg.last_submitted_at
          });
        } else {
          nonParticipants.push({
            id: sId,
            fullName: s.full_name,
            username: s.username,
            usn: s.usn || null,
            email: s.email
          });
        }
      }
      const eligibleCount = students.length;
      const participationRate = eligibleCount > 0 ? Math.round((participants.length * 1000) / eligibleCount) / 10 : 0;

      return sendJson(res, 200, {
        exam: mapExam(examRow),
        summary: {
          eligibleStudents: eligibleCount,
          participatedCount: participants.length,
          pendingCount: nonParticipants.length,
          participationRate
        },
        participants,
        nonParticipants
      });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)\/report$/);
    if (method === 'GET' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const examRow = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]);
      if (!examRow) throw new HttpError(404, 'Exam not found.');

      const [eligibleRow, resultsRows] = await Promise.all([
        db.get("SELECT COUNT(*) AS cnt FROM users WHERE role = 'STUDENT' AND active = 1"),
        db.all(`${BASE_RESULT_SELECT} WHERE r.exam_id = ? ORDER BY r.percentage DESC, r.time_taken_seconds ASC, r.id DESC`, [examId])
      ]);
      const results = resultsRows.map(mapResult);
      const uniqueStudents = new Set(results.map((r) => r.studentId)).size;
      const eligibleStudents = Number(eligibleRow?.cnt || 0);
      const passedCount = results.filter((r) => r.passed).length;
      const failedCount = results.length - passedCount;
      const pcts = results.map((r) => Number(r.percentage || 0));
      const highestPercentage = pcts.length ? Math.max(...pcts) : 0;
      const lowestPercentage = pcts.length ? Math.min(...pcts) : 0;
      const averagePercentage = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
      const avgTimeSeconds = results.length ? Math.round(results.reduce((a, r) => a + r.timeTakenSeconds, 0) / results.length) : 0;

      const bands = { band0_39: 0, band40_59: 0, band60_79: 0, band80_100: 0 };
      for (const p of pcts) {
        if (p < 40) bands.band0_39 += 1;
        else if (p < 60) bands.band40_59 += 1;
        else if (p < 80) bands.band60_79 += 1;
        else bands.band80_100 += 1;
      }

      return sendJson(res, 200, {
        exam: mapExam(examRow),
        metrics: {
          eligibleStudents,
          participatedStudents: uniqueStudents,
          participationRate: eligibleStudents > 0 ? Math.round((uniqueStudents * 1000) / eligibleStudents) / 10 : 0,
          totalSubmissions: results.length,
          passedCount,
          failedCount,
          passRate: results.length > 0 ? Math.round((passedCount * 1000) / results.length) / 10 : 0,
          highestPercentage,
          averagePercentage,
          lowestPercentage,
          avgTimeSeconds
        },
        bands,
        results
      });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)\/publish$/);
    if (method === 'PATCH' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const body = await readJsonBody(req);
      const publish = Boolean(body.published);
      const exam = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId]);
      if (!exam) throw new HttpError(404, 'Exam not found.');
      if (publish) {
        if (Number(exam.question_count) <= 0) {
          throw new HttpError(400, 'Add at least one question before publishing this exam.');
        }
        if (Number(exam.passing_marks) > Number(exam.total_marks)) {
          throw new HttpError(400, `Passing marks (${exam.passing_marks}) exceed total marks (${exam.total_marks}).`);
        }
      }
      await db.run('UPDATE exams SET is_published = ? WHERE id = ?', [publish ? 1 : 0, examId]);
      return sendJson(res, 200, { exam: mapExam(await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [examId])) });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)\/questions\/bulk$/);
    if (method === 'POST' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const exam = await db.get('SELECT id FROM exams WHERE id = ?', [examId]);
      if (!exam) throw new HttpError(404, 'Please select a valid exam.');

      const body = await readJsonBody(req);
      const rawList = Array.isArray(body.questions) ? body.questions : [];
      if (rawList.length === 0) {
        throw new HttpError(400, 'Provide at least one question to import.');
      }
      if (rawList.length > 100) {
        throw new HttpError(400, 'Cannot import more than 100 questions at once.');
      }

      const validated = rawList.map((item, idx) => {
        const prefix = `Item ${idx + 1}: `;
        try {
          const qText = requireNonBlank(item?.questionText, 'Question Text', 5, 1000);
          const optA = requireNonBlank(item?.optionA, 'Option A', 1, 300);
          const optB = requireNonBlank(item?.optionB, 'Option B', 1, 300);
          const optC = requireNonBlank(item?.optionC, 'Option C', 1, 300);
          const optD = requireNonBlank(item?.optionD, 'Option D', 1, 300);
          const correct = String(item?.correctOption || '').trim().toUpperCase();
          if (!['A', 'B', 'C', 'D'].includes(correct)) {
            throw new HttpError(400, 'Correct option must be A, B, C, or D.');
          }
          const marks = item?.marks !== undefined && item?.marks !== '' ? validateInt(item.marks, 'Marks', 1, 100) : 10;
          const explanation = typeof item?.explanation === 'string' ? item.explanation.trim() : '';
          if (explanation.length > 500) {
            throw new HttpError(400, 'Explanation must not exceed 500 characters.');
          }
          return { qText, optA, optB, optC, optD, correct, marks, explanation };
        } catch (err) {
          throw new HttpError(400, `${prefix}${err.message}`);
        }
      });

      const now = new Date().toISOString().slice(0, 19);
      const placeholders = validated.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const flatParams = [];
      for (const q of validated) {
        flatParams.push(examId, q.qText, q.optA, q.optB, q.optC, q.optD, q.correct, q.marks, q.explanation, now);
      }
      await db.run(
        `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at) VALUES ${placeholders}`,
        flatParams
      );
      await db.run('UPDATE exams SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0) WHERE id = ?', [examId, examId]);
      const questions = (await db.all(
        'SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at FROM questions WHERE exam_id = ? ORDER BY id ASC',
        [examId]
      )).map((q) => mapQuestion(q, true));
      return sendJson(res, 201, { importedCount: validated.length, questions });
    }

    match = pathname.match(/^\/api\/admin\/exams\/(\d+)\/questions$/);
    if (method === 'GET' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const exam = await db.get('SELECT id FROM exams WHERE id = ?', [examId]);
      if (!exam) throw new HttpError(404, 'Examination not found.');
      const questions = (await db.all(
        'SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at FROM questions WHERE exam_id = ? ORDER BY id ASC',
        [examId]
      )).map((q) => mapQuestion(q, true));
      return sendJson(res, 200, { questions });
    }

    if (method === 'POST' && match) {
      await requireAdmin(req, db);
      const examId = Number(match[1]);
      const exam = await db.get('SELECT id FROM exams WHERE id = ?', [examId]);
      if (!exam) throw new HttpError(404, 'Please select a valid exam.');

      const body = await readJsonBody(req);
      const qText = requireNonBlank(body.questionText, 'Question Text', 5, 1000);
      const optA = requireNonBlank(body.optionA, 'Option A', 1, 300);
      const optB = requireNonBlank(body.optionB, 'Option B', 1, 300);
      const optC = requireNonBlank(body.optionC, 'Option C', 1, 300);
      const optD = requireNonBlank(body.optionD, 'Option D', 1, 300);
      const correct = String(body.correctOption || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(correct)) throw new HttpError(400, 'Correct option must be A, B, C, or D.');
      const marks = validateInt(body.marks, 'Marks', 1, 100);
      const explanation = typeof body.explanation === 'string' ? body.explanation.trim() : '';
      if (explanation.length > 500) throw new HttpError(400, 'Explanation must not exceed 500 characters.');

      const now = new Date().toISOString().slice(0, 19);
      const qId = await db.insert(
        'INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [examId, qText, optA, optB, optC, optD, correct, marks, explanation, now]
      );
      await db.run('UPDATE exams SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0) WHERE id = ?', [examId, examId]);

      const created = mapQuestion(
        await db.get('SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at FROM questions WHERE id = ?', [qId]),
        true
      );
      return sendJson(res, 201, { question: created });
    }

    match = pathname.match(/^\/api\/admin\/questions\/(\d+)$/);
    if (method === 'PUT' && match) {
      await requireAdmin(req, db);
      const questionId = Number(match[1]);
      const existing = await db.get('SELECT id, exam_id FROM questions WHERE id = ?', [questionId]);
      if (!existing) throw new HttpError(404, 'Question not found.');

      const body = await readJsonBody(req);
      const qText = requireNonBlank(body.questionText, 'Question Text', 5, 1000);
      const optA = requireNonBlank(body.optionA, 'Option A', 1, 300);
      const optB = requireNonBlank(body.optionB, 'Option B', 1, 300);
      const optC = requireNonBlank(body.optionC, 'Option C', 1, 300);
      const optD = requireNonBlank(body.optionD, 'Option D', 1, 300);
      const correct = String(body.correctOption || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(correct)) throw new HttpError(400, 'Correct option must be A, B, C, or D.');
      const marks = validateInt(body.marks, 'Marks', 1, 100);
      const explanation = typeof body.explanation === 'string' ? body.explanation.trim() : '';
      if (explanation.length > 500) throw new HttpError(400, 'Explanation must not exceed 500 characters.');

      await db.run(
        'UPDATE questions SET question_text = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?, correct_option = ?, marks = ?, explanation = ? WHERE id = ?',
        [qText, optA, optB, optC, optD, correct, marks, explanation, questionId]
      );
      await db.run('UPDATE exams SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0) WHERE id = ?', [existing.exam_id, existing.exam_id]);
      const examAfter = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [existing.exam_id]);
      let unpublishedDueToMarks = false;
      if (examAfter && Number(examAfter.is_published) === 1 && Number(examAfter.passing_marks) > Number(examAfter.total_marks)) {
        await db.run('UPDATE exams SET is_published = 0 WHERE id = ?', [existing.exam_id]);
        unpublishedDueToMarks = true;
      }

      const updated = mapQuestion(
        await db.get('SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at FROM questions WHERE id = ?', [questionId]),
        true
      );
      return sendJson(res, 200, { question: updated, unpublishedDueToMarks });
    }

    if (method === 'DELETE' && match) {
      await requireAdmin(req, db);
      const questionId = Number(match[1]);
      const existing = await db.get('SELECT id, exam_id FROM questions WHERE id = ?', [questionId]);
      if (!existing) throw new HttpError(404, 'Question not found.');

      await db.run('DELETE FROM questions WHERE id = ?', [questionId]);
      await db.run('UPDATE exams SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0) WHERE id = ?', [existing.exam_id, existing.exam_id]);

      const exam = await db.get(`${BASE_EXAM_SELECT} WHERE e.id = ?`, [existing.exam_id]);
      if (exam && Number(exam.is_published) === 1 && (Number(exam.question_count) === 0 || Number(exam.passing_marks) > Number(exam.total_marks))) {
        await db.run('UPDATE exams SET is_published = 0 WHERE id = ?', [existing.exam_id]);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'GET' && pathname === '/api/admin/users') {
      await requireAdmin(req, db);
      const rows = await db.all(`
        SELECT u.id, u.full_name, u.username, u.usn, u.email, u.role, u.active,
               u.token_version, u.needs_password_setup, u.created_at,
               COALESCE(s.attempt_count, 0) AS attempt_count,
               COALESCE(s.passed_count, 0) AS passed_count,
               COALESCE(s.avg_percentage, 0) AS avg_percentage,
               COALESCE(s.best_percentage, 0) AS best_percentage
        FROM users u
        LEFT JOIN (
          SELECT student_id,
                 COUNT(*) AS attempt_count,
                 SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) AS passed_count,
                 AVG(percentage) AS avg_percentage,
                 MAX(percentage) AS best_percentage
          FROM results
          GROUP BY student_id
        ) s ON s.student_id = u.id
        ORDER BY u.role ASC, u.created_at DESC
      `);
      const users = rows.map((row) => ({
        ...sanitizeUser(row),
        attemptCount: Number(row.attempt_count ?? 0),
        passedCount: Number(row.passed_count ?? 0),
        avgPercentage: Number(row.avg_percentage ?? 0),
        bestPercentage: Number(row.best_percentage ?? 0)
      }));
      return sendJson(res, 200, { users });
    }

    if (method === 'POST' && pathname === '/api/admin/users') {
      await requireAdmin(req, db);
      const body = await readJsonBody(req);
      const cleanName = requireNonBlank(body.fullName, 'Full Name', 2, 80);
      const cleanUsername = validateUsername(body.username);
      const cleanUsn = validateOptionalUsn(body.usn);
      const cleanEmail = validateEmail(body.email);
      const role = body.role === 'ADMIN' ? 'ADMIN' : 'STUDENT';
      if (role === 'ADMIN' && !isAuthorizedAdminEmail(cleanEmail)) {
        throw new HttpError(400, 'Only authorized administration emails may be assigned the Administrator role.');
      }
      if (role === 'STUDENT' && isAuthorizedAdminEmail(cleanEmail)) {
        throw new HttpError(400, `Email '${cleanEmail}' is reserved for Administration.`);
      }
      validatePassword(body.password, body.confirmPassword);

      if (await db.get('SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [cleanUsername])) {
        throw new HttpError(400, `Username '${cleanUsername}' is already taken.`);
      }
      if (cleanUsn && await db.get('SELECT 1 FROM users WHERE LOWER(usn) = LOWER(?) LIMIT 1', [cleanUsn])) {
        throw new HttpError(400, `USN '${cleanUsn}' is already registered.`);
      }
      if (await db.get('SELECT 1 FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [cleanEmail])) {
        throw new HttpError(400, `Email '${cleanEmail}' is already registered.`);
      }

      const now = new Date().toISOString().slice(0, 19);
      const hash = await hashPasswordAsync(body.password);
      const newId = await db.insert(
        'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, token_version, needs_password_setup, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, 0, ?)',
        [cleanName, cleanUsername, cleanUsn, cleanEmail, hash, role, now]
      );

      const created = sanitizeUser(
        await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [newId])
      );
      return sendJson(res, 201, { user: created });
    }

    match = pathname.match(/^\/api\/admin\/users\/(\d+)\/active$/);
    if (method === 'PATCH' && match) {
      const admin = await requireAdmin(req, db);
      const userId = Number(match[1]);
      const targetUser = await db.get('SELECT id FROM users WHERE id = ?', [userId]);
      if (!targetUser) throw new HttpError(404, 'User not found.');
      const body = await readJsonBody(req);
      const active = Boolean(body.active);
      if (userId === admin.id && !active) {
        throw new HttpError(400, 'You cannot deactivate your own active session.');
      }
      await db.run(
        'UPDATE users SET active = ?, token_version = COALESCE(token_version, 1) + CASE WHEN ? = 0 THEN 1 ELSE 0 END WHERE id = ?',
        [active ? 1 : 0, active ? 1 : 0, userId]
      );
      return sendJson(res, 200, { ok: true });
    }

    match = pathname.match(/^\/api\/admin\/users\/(\d+)\/password$/);
    if (method === 'PUT' && match) {
      await requireAdmin(req, db);
      const userId = Number(match[1]);
      const targetUser = await db.get('SELECT id FROM users WHERE id = ?', [userId]);
      if (!targetUser) throw new HttpError(404, 'User not found.');
      const body = await readJsonBody(req);
      validatePassword(body.newPassword, body.confirmPassword);
      const nextHash = await hashPasswordAsync(body.newPassword);
      await db.run(
        'UPDATE users SET password_hash = ?, needs_password_setup = 0, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
        [nextHash, userId]
      );
      return sendJson(res, 200, { ok: true });
    }

    match = pathname.match(/^\/api\/admin\/users\/(\d+)\/details$/);
    if (method === 'GET' && match) {
      await requireAdmin(req, db);
      const userId = Number(match[1]);
      const user = sanitizeUser(
        await db.get(`SELECT ${USER_PUBLIC_COLS} FROM users WHERE id = ?`, [userId])
      );
      if (!user) throw new HttpError(404, 'User not found.');
      const results = (await db.all(`${BASE_RESULT_SELECT} WHERE r.student_id = ? ORDER BY r.submitted_at DESC, r.id DESC`, [userId])).map(mapResult);
      return sendJson(res, 200, { user, results });
    }

    if (method === 'GET' && pathname === '/api/admin/results') {
      await requireAdmin(req, db);
      const results = (await db.all(`${BASE_RESULT_SELECT} ORDER BY r.submitted_at DESC, r.id DESC`)).map(mapResult);
      return sendJson(res, 200, { results });
    }

    if (method === 'GET' && pathname === '/api/admin/results/csv') {
      await requireAdmin(req, db);
      const examFilterId = Number.parseInt(urlObj.searchParams.get('examId') || '', 10);
      const statusFilter = (urlObj.searchParams.get('status') || '').trim().toUpperCase();
      const whereParts = [];
      const params = [];
      if (Number.isInteger(examFilterId) && examFilterId > 0) {
        whereParts.push('r.exam_id = ?');
        params.push(examFilterId);
      }
      if (statusFilter === 'PASSED') {
        whereParts.push('r.passed = 1');
      } else if (statusFilter === 'FAILED') {
        whereParts.push('r.passed = 0');
      }
      const whereClause = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';
      const results = (await db.all(`${BASE_RESULT_SELECT} ${whereClause} ORDER BY r.submitted_at DESC, r.id DESC`, params)).map(mapResult);
      const lines = [
        'Result ID,Student Name,USN,Username,Exam Title,Subject,Score,Total Marks,Percentage,Status,Correct,Wrong,Unanswered,Time Taken,Submitted At'
      ];
      for (const r of results) {
        lines.push([
          r.id,
          escapeCsv(r.studentName),
          escapeCsv(r.studentUsn || ''),
          escapeCsv(r.studentUsername),
          escapeCsv(r.examTitle),
          escapeCsv(r.subject),
          r.score,
          r.totalMarks,
          `${Number(r.percentage).toFixed(2)}%`,
          r.passed ? 'PASSED' : 'FAILED',
          r.correctCount,
          r.wrongCount,
          r.unansweredCount,
          formatDuration(r.timeTakenSeconds),
          (r.submittedAt || '').replace('T', ' ').slice(0, 19)
        ].join(','));
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="exam_results.csv"');
      res.end(lines.join('\r\n'));
      return;
    }

    return sendJson(res, 404, { error: `Unknown API route: ${method} ${pathname}` });
  } catch (err) {
    if (err instanceof HttpError) {
      return sendJson(res, err.status, { error: err.message });
    }
    console.error('[API Error]', err);
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
}

module.exports = { handleApi };
