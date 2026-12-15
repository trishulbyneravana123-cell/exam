const fs = require('node:fs');
const path = require('node:path');
const { hashPassword, verifyPassword } = require('./crypto');
const { EXAM_CATALOG } = require('./examCatalog');

const AUTHORIZED_ADMIN_EMAILS = [
  'meghan.dc19@gmail.com',
  'trishulbyneravana123@gmail.com',
  'adithyapy23@gmail.com'
];
const PRESET_ADMIN_PASSWORD = process.env.ADMIN_PRESET_PASSWORD || 'J@va4all0fyou';

function isAuthorizedAdminEmail(email) {
  return typeof email === 'string' && AUTHORIZED_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

function toPgPlaceholders(sql) {
  let idx = 0;
  let inSingle = false;
  let out = '';
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingle = !inSingle;
      out += ch;
    } else if (ch === '?' && !inSingle) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function createPostgresAdapter(connectionString) {
  const { neon } = require('@neondatabase/serverless');
  const sqlClient = neon(connectionString);

  return {
    isPostgres: true,
    async all(sql, params = []) {
      return sqlClient.query(toPgPlaceholders(sql), params);
    },
    async get(sql, params = []) {
      const rows = await sqlClient.query(toPgPlaceholders(sql), params);
      return rows[0];
    },
    async run(sql, params = []) {
      await sqlClient.query(toPgPlaceholders(sql), params);
      return {};
    },
    async insert(sql, params = []) {
      const rows = await sqlClient.query(`${toPgPlaceholders(sql)} RETURNING id`, params);
      return Number(rows[0].id);
    },
    async exec(sql) {
      await sqlClient.query(sql, []);
    },
    async transactionQueries(buildQueriesFn) {
      return sqlClient.transaction((txn) => buildQueriesFn((sql, params = []) => txn.query(toPgPlaceholders(sql), params)));
    },
    async submitExamAtomic({
      examId,
      studentId,
      score,
      totalMarks,
      passingMarks,
      percentage,
      correctCount,
      wrongCount,
      unansweredCount,
      passed,
      timeTakenSeconds,
      submittedAt,
      attemptId,
      evaluated
    }) {
      const valueClauses = [];
      const ansParams = [];
      let pIdx = 17;
      for (const item of evaluated) {
        valueClauses.push(`($${pIdx + 1}::int, $${pIdx + 2}::text, $${pIdx + 3}::int)`);
        ansParams.push(item.questionId, item.selectedOption || null, item.isCorrect ? 1 : 0);
        pIdx += 3;
      }

      const cteSql = `
        WITH guard AS (
          SELECT e.id
          FROM exams e
          WHERE e.id = $1
            AND e.is_published = 1
            AND (e.allow_multiple_attempts = 1 OR NOT EXISTS (
              SELECT 1 FROM results r WHERE r.exam_id = e.id AND r.student_id = $2
            ))
        ),
        ins_res AS (
          INSERT INTO results (
            exam_id, student_id, score, total_marks, passing_marks,
            percentage, correct_count, wrong_count, unanswered_count,
            passed, time_taken_seconds, submitted_at
          )
          SELECT $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
          FROM guard
          RETURNING id
        ),
        upd_att AS (
          UPDATE exam_attempts
          SET submitted_at = $15
          WHERE id = COALESCE($16::int, -1)
            AND student_id = $17
            AND submitted_at IS NULL
            AND EXISTS (SELECT 1 FROM ins_res)
        ),
        ins_ans AS (
          INSERT INTO student_answers (result_id, question_id, selected_option, is_correct)
          SELECT r.id, a.question_id, a.selected_option, a.is_correct
          FROM ins_res r
          CROSS JOIN (VALUES ${valueClauses.join(', ')}) AS a(question_id, selected_option, is_correct)
        )
        SELECT id FROM ins_res
      `;

      const cteParams = [
        examId,
        studentId,
        examId,
        studentId,
        score,
        totalMarks,
        passingMarks,
        percentage,
        correctCount,
        wrongCount,
        unansweredCount,
        passed ? 1 : 0,
        timeTakenSeconds,
        submittedAt,
        submittedAt,
        attemptId ?? null,
        studentId,
        ...ansParams
      ];

      const txRes = await sqlClient.transaction((txn) => [
        txn.query('SELECT pg_advisory_xact_lock($1, $2)', [examId, studentId]),
        txn.query(cteSql, cteParams)
      ]);

      const rows = txRes[1] || [];
      if (rows.length === 0) {
        return null;
      }
      return Number(rows[0].id);
    }
  };
}

function resolveSqlitePath() {
  if (process.env.DB_PATH) {
    return path.resolve(process.env.DB_PATH);
  }
  const bundledPath = path.join(process.cwd(), 'data', 'online_exam.db');
  if (process.env.VERCEL) {
    const tmpPath = '/tmp/online_exam.db';
    if (!fs.existsSync(tmpPath) && fs.existsSync(bundledPath)) {
      fs.copyFileSync(bundledPath, tmpPath);
    }
    return tmpPath;
  }
  return bundledPath;
}

function createSqliteAdapter() {
  const { DatabaseSync } = require('node:sqlite');
  const dbPath = resolveSqlitePath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');

  return {
    isPostgres: false,
    _raw: sqlite,
    async all(sql, params = []) {
      return sqlite.prepare(sql).all(...params);
    },
    async get(sql, params = []) {
      return sqlite.prepare(sql).get(...params);
    },
    async run(sql, params = []) {
      return sqlite.prepare(sql).run(...params);
    },
    async insert(sql, params = []) {
      const res = sqlite.prepare(sql).run(...params);
      return Number(res.lastInsertRowid);
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
    async submitExamAtomic({
      examId,
      studentId,
      score,
      totalMarks,
      passingMarks,
      percentage,
      correctCount,
      wrongCount,
      unansweredCount,
      passed,
      timeTakenSeconds,
      submittedAt,
      attemptId,
      evaluated
    }) {
      sqlite.exec('BEGIN IMMEDIATE;');
      try {
        const exam = sqlite.prepare('SELECT id, is_published, allow_multiple_attempts FROM exams WHERE id = ?').get(examId);
        if (!exam || Number(exam.is_published) !== 1) {
          sqlite.exec('ROLLBACK;');
          return null;
        }
        if (Number(exam.allow_multiple_attempts) !== 1) {
          const existing = sqlite.prepare('SELECT 1 FROM results WHERE exam_id = ? AND student_id = ? LIMIT 1').get(examId, studentId);
          if (existing) {
            sqlite.exec('ROLLBACK;');
            return null;
          }
        }

        const res = sqlite.prepare(`
          INSERT INTO results (
            exam_id, student_id, score, total_marks, passing_marks,
            percentage, correct_count, wrong_count, unanswered_count,
            passed, time_taken_seconds, submitted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          examId,
          studentId,
          score,
          totalMarks,
          passingMarks,
          percentage,
          correctCount,
          wrongCount,
          unansweredCount,
          passed ? 1 : 0,
          timeTakenSeconds,
          submittedAt
        );
        const resultId = Number(res.lastInsertRowid);

        const insAns = sqlite.prepare(
          'INSERT INTO student_answers (result_id, question_id, selected_option, is_correct) VALUES (?, ?, ?, ?)'
        );
        for (const item of evaluated) {
          insAns.run(resultId, item.questionId, item.selectedOption || null, item.isCorrect ? 1 : 0);
        }

        if (attemptId) {
          sqlite.prepare(
            'UPDATE exam_attempts SET submitted_at = ? WHERE id = ? AND student_id = ? AND submitted_at IS NULL'
          ).run(submittedAt, attemptId, studentId);
        }

        sqlite.exec('COMMIT;');
        return resultId;
      } catch (err) {
        try { sqlite.exec('ROLLBACK;'); } catch { /* ignore */ }
        throw err;
      }
    }
  };
}

async function initPostgresSchema(db) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL,
      usn TEXT,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'STUDENT')),
      active INTEGER NOT NULL DEFAULT 1,
      token_version INTEGER NOT NULL DEFAULT 1,
      needs_password_setup INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS needs_password_setup INTEGER NOT NULL DEFAULT 0`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_usn_lower ON users (LOWER(usn)) WHERE usn IS NOT NULL`,
    `CREATE TABLE IF NOT EXISTS exams (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      subject TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
      total_marks INTEGER NOT NULL DEFAULT 0 CHECK (total_marks >= 0),
      passing_marks INTEGER NOT NULL DEFAULT 0 CHECK (passing_marks >= 0),
      is_published INTEGER NOT NULL DEFAULT 0,
      allow_multiple_attempts INTEGER NOT NULL DEFAULT 1,
      starts_at TEXT,
      ends_at TEXT,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL
    )`,
    `ALTER TABLE exams ADD COLUMN IF NOT EXISTS starts_at TEXT`,
    `ALTER TABLE exams ADD COLUMN IF NOT EXISTS ends_at TEXT`,
    `CREATE TABLE IF NOT EXISTS questions (
      id SERIAL PRIMARY KEY,
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
      marks INTEGER NOT NULL DEFAULT 10 CHECK (marks > 0),
      explanation TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS results (
      id SERIAL PRIMARY KEY,
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      score INTEGER NOT NULL CHECK (score >= 0),
      total_marks INTEGER NOT NULL CHECK (total_marks >= 0),
      passing_marks INTEGER,
      percentage DOUBLE PRECISION NOT NULL,
      correct_count INTEGER NOT NULL,
      wrong_count INTEGER NOT NULL,
      unanswered_count INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL
    )`,
    `ALTER TABLE results ADD COLUMN IF NOT EXISTS passing_marks INTEGER`,
    `CREATE TABLE IF NOT EXISTS student_answers (
      id SERIAL PRIMARY KEY,
      result_id INTEGER NOT NULL REFERENCES results(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      selected_option TEXT CHECK (selected_option IS NULL OR selected_option IN ('A', 'B', 'C', 'D')),
      is_correct INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS exam_attempts (
      id SERIAL PRIMARY KEY,
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      flags_json TEXT NOT NULL DEFAULT '[]',
      submitted_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS arena_sessions (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
      is_daily_challenge INTEGER NOT NULL DEFAULT 0,
      challenge_date TEXT,
      seed TEXT NOT NULL,
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submitted_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS arena_scores (
      id SERIAL PRIMARY KEY,
      session_id INTEGER NOT NULL UNIQUE REFERENCES arena_sessions(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
      is_daily_challenge INTEGER NOT NULL DEFAULT 0,
      challenge_date TEXT,
      completed INTEGER NOT NULL DEFAULT 1,
      correct_count INTEGER NOT NULL DEFAULT 0,
      total_items INTEGER NOT NULL DEFAULT 0,
      mistakes INTEGER NOT NULL DEFAULT 0,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      details_json TEXT NOT NULL DEFAULT '{}',
      played_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS arena_profiles (
      student_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_play_date TEXT,
      badges_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id)`,
    `CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id)`,
    `CREATE INDEX IF NOT EXISTS idx_results_exam ON results(exam_id)`,
    `CREATE INDEX IF NOT EXISTS idx_answers_result ON student_answers(result_id)`,
    `CREATE INDEX IF NOT EXISTS idx_attempts_student_exam ON exam_attempts(student_id, exam_id)`,
    `CREATE INDEX IF NOT EXISTS idx_arena_scores_student ON arena_scores(student_id, played_at)`,
    `CREATE INDEX IF NOT EXISTS idx_arena_scores_game ON arena_scores(game_id, score)`
  ];

  // Batch DDL into a single Neon HTTP transaction instead of 12 sequential round-trips.
  await db.transactionQueries((qFn) => statements.map((stmt) => qFn(stmt)));
}

async function ensureSqliteColumn(db, tableName, columnName, columnDef) {
  const cols = await db.all(`PRAGMA table_info(${tableName})`);
  const found = cols.some((c) => String(c.name).toLowerCase() === columnName.toLowerCase());
  if (!found) {
    await db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

async function initSqliteSchema(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      usn TEXT COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'STUDENT')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      subject TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
      total_marks INTEGER NOT NULL DEFAULT 0 CHECK (total_marks >= 0),
      passing_marks INTEGER NOT NULL DEFAULT 0 CHECK (passing_marks >= 0),
      is_published INTEGER NOT NULL DEFAULT 0,
      allow_multiple_attempts INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
      marks INTEGER NOT NULL DEFAULT 10 CHECK (marks > 0),
      explanation TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      score INTEGER NOT NULL CHECK (score >= 0),
      total_marks INTEGER NOT NULL CHECK (total_marks >= 0),
      percentage REAL NOT NULL,
      correct_count INTEGER NOT NULL,
      wrong_count INTEGER NOT NULL,
      unanswered_count INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL,
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS student_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      result_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      selected_option TEXT CHECK (selected_option IS NULL OR selected_option IN ('A', 'B', 'C', 'D')),
      is_correct INTEGER NOT NULL,
      FOREIGN KEY (result_id) REFERENCES results(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      flags_json TEXT NOT NULL DEFAULT '[]',
      submitted_at TEXT,
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS arena_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
      is_daily_challenge INTEGER NOT NULL DEFAULT 0,
      challenge_date TEXT,
      seed TEXT NOT NULL,
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submitted_at TEXT,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS arena_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL UNIQUE,
      student_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
      is_daily_challenge INTEGER NOT NULL DEFAULT 0,
      challenge_date TEXT,
      completed INTEGER NOT NULL DEFAULT 1,
      correct_count INTEGER NOT NULL DEFAULT 0,
      total_items INTEGER NOT NULL DEFAULT 0,
      mistakes INTEGER NOT NULL DEFAULT 0,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      details_json TEXT NOT NULL DEFAULT '{}',
      played_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES arena_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS arena_profiles (
      student_id INTEGER PRIMARY KEY,
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_play_date TEXT,
      badges_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id);
    CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id);
    CREATE INDEX IF NOT EXISTS idx_results_exam ON results(exam_id);
    CREATE INDEX IF NOT EXISTS idx_answers_result ON student_answers(result_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_student_exam ON exam_attempts(student_id, exam_id);
    CREATE INDEX IF NOT EXISTS idx_arena_scores_student ON arena_scores(student_id, played_at);
    CREATE INDEX IF NOT EXISTS idx_arena_scores_game ON arena_scores(game_id, score);
  `);

  await ensureSqliteColumn(db, 'exams', 'allow_multiple_attempts', 'INTEGER NOT NULL DEFAULT 1');
  await ensureSqliteColumn(db, 'exams', 'starts_at', 'TEXT');
  await ensureSqliteColumn(db, 'exams', 'ends_at', 'TEXT');
  await ensureSqliteColumn(db, 'users', 'usn', 'TEXT COLLATE NOCASE');
  await ensureSqliteColumn(db, 'users', 'token_version', 'INTEGER NOT NULL DEFAULT 1');
  await ensureSqliteColumn(db, 'users', 'needs_password_setup', 'INTEGER NOT NULL DEFAULT 0');
  await ensureSqliteColumn(db, 'results', 'passing_marks', 'INTEGER');
  await db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_usn ON users(usn COLLATE NOCASE) WHERE usn IS NOT NULL;');
}

async function seedIfEmpty(db) {
  const row = await db.get('SELECT COUNT(*) AS cnt FROM users');
  if (row && Number(row.cnt) > 0) {
    return;
  }

  const now = new Date().toISOString().slice(0, 19);
  const adminPassHash = hashPassword(PRESET_ADMIN_PASSWORD);

  const insertUserSql = 'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)';
  const insertExamSql = 'INSERT INTO exams (title, description, subject, duration_minutes, total_marks, passing_marks, is_published, allow_multiple_attempts, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
  const insertQuestionSql = 'INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
  const insertResultSql = 'INSERT INTO results (exam_id, student_id, score, total_marks, percentage, correct_count, wrong_count, unanswered_count, passed, time_taken_seconds, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
  const insertAnswerSql = 'INSERT INTO student_answers (result_id, question_id, selected_option, is_correct) VALUES (?, ?, ?, ?)';

  const adminId = await db.insert(insertUserSql, ['Meghan', 'meghan_admin', null, 'meghan.dc19@gmail.com', adminPassHash, 'ADMIN', now]);
  await db.insert(insertUserSql, ['Trishul', 'trishul_admin', null, 'trishulbyneravana123@gmail.com', adminPassHash, 'ADMIN', now]);
  await db.insert(insertUserSql, ['Adithya', 'adithya_admin', null, 'adithyapy23@gmail.com', adminPassHash, 'ADMIN', now]);
  const aliceId = await db.insert(insertUserSql, ['Alice Johnson', 'alice', '1MS22CS001', 'alice@student.edu', hashPassword('student123'), 'STUDENT', now]);
  const bobId = await db.insert(insertUserSql, ['Bob Martinez', 'bob', '1MS22CS002', 'bob@student.edu', hashPassword('student123'), 'STUDENT', now]);

  const { examIds, questionIdsByExam } = await syncDefaultExamBank(db, adminId);

  const javaExamId = examIds.get('Core Java & OOP Fundamentals');
  const javaQIds = (questionIdsByExam.get(javaExamId) || []).slice(0, 5);
  const sqlExamId = examIds.get('SQL & Relational Database Design');
  const sqlQIds = (questionIdsByExam.get(sqlExamId) || []).slice(0, 5);

  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 19);
  const oneDayAgo = new Date(Date.now() - 86400000).toISOString().slice(0, 19);

  if (javaExamId && javaQIds.length === 5) {
    const r1 = await db.insert(insertResultSql, [javaExamId, aliceId, 40, 50, 80.0, 4, 1, 0, 1, 412, twoDaysAgo]);
    const r1Opts = ['B', 'C', 'B', 'A', 'A'];
    for (let i = 0; i < javaQIds.length; i += 1) {
      await db.insert(insertAnswerSql, [r1, javaQIds[i], r1Opts[i], i === 3 ? 0 : 1]);
    }
  }

  if (sqlExamId && sqlQIds.length === 5) {
    const r2 = await db.insert(insertResultSql, [sqlExamId, bobId, 30, 50, 60.0, 3, 2, 0, 1, 365, oneDayAgo]);
    const r2Opts = ['C', 'B', 'A', 'B', 'D'];
    for (let i = 0; i < sqlQIds.length; i += 1) {
      await db.insert(insertAnswerSql, [r2, sqlQIds[i], r2Opts[i], i === 2 || i === 4 ? 0 : 1]);
    }
  }
}

async function batchInsertQuestions(db, examId, questions, now) {
  if (!questions || questions.length === 0) return [];
  const placeholders = questions.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
  const params = [];
  for (const q of questions) {
    params.push(examId, q.text, q.a, q.b, q.c, q.d, q.correct, q.marks, q.explanation, now);
  }
  await db.run(
    `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at) VALUES ${placeholders}`,
    params
  );
  const rows = await db.all('SELECT id FROM questions WHERE exam_id = ? ORDER BY id ASC', [examId]);
  return rows.map((r) => Number(r.id));
}

async function syncDefaultExamBank(db, fallbackAdminId = null) {
  let adminId = fallbackAdminId;
  if (!adminId) {
    const adminRow = await db.get("SELECT id FROM users WHERE role = 'ADMIN' AND active = 1 ORDER BY id ASC LIMIT 1");
    adminId = adminRow ? Number(adminRow.id) : null;
  }
  const examIds = new Map();
  const questionIdsByExam = new Map();
  if (!adminId) return { examIds, questionIdsByExam };

  // Fast path: if all 9 catalog exams exist once with >= 25 questions each and no duplicate catalog titles, skip sync
  const catalogTitles = EXAM_CATALOG.map((e) => e.title);
  const titlePlaceholders = catalogTitles.map(() => '?').join(', ');
  const existingExamsCheck = await db.all(
    `SELECT id, title, (SELECT COUNT(*) FROM questions q WHERE q.exam_id = exams.id) AS qcount FROM exams WHERE title IN (${titlePlaceholders})`,
    catalogTitles
  );
  const uniqueTitles = new Set(existingExamsCheck.map((r) => r.title));
  const exactCountsOk = existingExamsCheck.length === EXAM_CATALOG.length
    && uniqueTitles.size === EXAM_CATALOG.length
    && existingExamsCheck.every((r) => Number(r.qcount) === 25);

  if (exactCountsOk && !fallbackAdminId) {
    return { examIds, questionIdsByExam };
  }

  const now = new Date().toISOString().slice(0, 19);

  if (db.isPostgres) {
    // Run atomically inside a single Postgres transaction under an advisory lock to prevent serverless cold-start races
    await db.transactionQueries((qFn) => {
      const queries = [qFn('SELECT pg_advisory_xact_lock(884201)')];

      // 1. Clean up any duplicate catalog exams/questions from prior concurrent cold starts
      queries.push(qFn(
        `DELETE FROM exams WHERE title IN (${titlePlaceholders}) AND id NOT IN (SELECT MIN(id) FROM exams WHERE title IN (${titlePlaceholders}) GROUP BY title)`,
        [...catalogTitles, ...catalogTitles]
      ));
      queries.push(qFn(
        'DELETE FROM questions WHERE id NOT IN (SELECT MIN(id) FROM questions GROUP BY exam_id, question_text)'
      ));

      // 2. Ensure each catalog exam exists (at most once) and insert any missing questions
      for (const examSeed of EXAM_CATALOG) {
        const totalMarks = examSeed.questions.reduce((s, q) => s + q.marks, 0);
        queries.push(qFn(
          `INSERT INTO exams (title, description, subject, duration_minutes, total_marks, passing_marks, is_published, allow_multiple_attempts, created_by, created_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE NOT EXISTS (SELECT 1 FROM exams WHERE title = ?)`,
          [
            examSeed.title,
            examSeed.description,
            examSeed.subject,
            examSeed.durationMinutes,
            totalMarks,
            examSeed.passingMarks,
            examSeed.published ? 1 : 0,
            examSeed.allowMultipleAttempts ? 1 : 0,
            adminId,
            now,
            examSeed.title
          ]
        ));

        for (const qItem of examSeed.questions) {
          queries.push(qFn(
            `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at)
             SELECT e.id, ?, ?, ?, ?, ?, ?, ?, ?, ?
             FROM exams e
             WHERE e.id = (SELECT MIN(id) FROM exams WHERE title = ?)
               AND NOT EXISTS (SELECT 1 FROM questions qq WHERE qq.exam_id = e.id AND qq.question_text = ?)`,
            [
              qItem.text, qItem.a, qItem.b, qItem.c, qItem.d, qItem.correct, qItem.marks, qItem.explanation, now,
              examSeed.title, qItem.text
            ]
          ));
        }

        queries.push(qFn(
          `UPDATE exams
           SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE questions.exam_id = exams.id), 0),
               duration_minutes = ?,
               passing_marks = CASE WHEN passing_marks <= 30 THEN ? ELSE passing_marks END
           WHERE title = ?`,
          [examSeed.durationMinutes, examSeed.passingMarks, examSeed.title]
        ));
      }

      return queries;
    });

    const finalExams = await db.all(`SELECT id, title FROM exams WHERE title IN (${titlePlaceholders})`, catalogTitles);
    for (const row of finalExams) {
      examIds.set(row.title, Number(row.id));
    }
    if (fallbackAdminId) {
      const qRows = await db.all('SELECT id, exam_id FROM questions ORDER BY id ASC');
      for (const qr of qRows) {
        const eId = Number(qr.exam_id);
        if (!questionIdsByExam.has(eId)) questionIdsByExam.set(eId, []);
        questionIdsByExam.get(eId).push(Number(qr.id));
      }
    }
    return { examIds, questionIdsByExam };
  }

  const existingExams = await db.all('SELECT id, title, passing_marks FROM exams');
  const existingExamMap = new Map();
  for (const row of existingExams) {
    existingExamMap.set(row.title, { id: Number(row.id), passingMarks: Number(row.passing_marks) });
  }

  const existingQuestionRows = await db.all('SELECT exam_id, question_text FROM questions');
  const existingTextsByExam = new Map();
  for (const row of existingQuestionRows) {
    const eId = Number(row.exam_id);
    if (!existingTextsByExam.has(eId)) existingTextsByExam.set(eId, new Set());
    existingTextsByExam.get(eId).add(row.question_text);
  }

  const insertExamSql = 'INSERT INTO exams (title, description, subject, duration_minutes, total_marks, passing_marks, is_published, allow_multiple_attempts, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

  for (const examSeed of EXAM_CATALOG) {
    const existing = existingExamMap.get(examSeed.title);
    let examId;
    const newlyCreated = !existing;
    if (newlyCreated) {
      const totalMarks = examSeed.questions.reduce((s, q) => s + q.marks, 0);
      examId = await db.insert(insertExamSql, [
        examSeed.title,
        examSeed.description,
        examSeed.subject,
        examSeed.durationMinutes,
        totalMarks,
        examSeed.passingMarks,
        examSeed.published ? 1 : 0,
        examSeed.allowMultipleAttempts ? 1 : 0,
        adminId,
        now
      ]);
    } else {
      examId = existing.id;
    }

    examIds.set(examSeed.title, examId);
    const presentSet = existingTextsByExam.get(examId) || new Set();
    const missing = examSeed.questions.filter((q) => !presentSet.has(q.text));

    if (missing.length > 0) {
      const ids = await batchInsertQuestions(db, examId, missing, now);
      questionIdsByExam.set(examId, ids);
      if (!newlyCreated) {
        const nextPass = existing.passingMarks <= 30 ? examSeed.passingMarks : existing.passingMarks;
        await db.run(
          'UPDATE exams SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0), duration_minutes = ?, passing_marks = ? WHERE id = ?',
          [examId, examSeed.durationMinutes, nextPass, examId]
        );
      }
    }
  }

  return { examIds, questionIdsByExam };
}

async function syncAuthorizedAdmins(db) {
  await db.run(
    `UPDATE users
     SET role = 'STUDENT',
         active = CASE WHEN LOWER(email) = 'admin@examportal.edu' THEN 0 ELSE active END
     WHERE role = 'ADMIN' AND LOWER(email) NOT IN (?, ?, ?)`,
    AUTHORIZED_ADMIN_EMAILS
  );

  const admins = [
    ['Meghan', 'meghan_admin', 'meghan.dc19@gmail.com'],
    ['Trishul', 'trishul_admin', 'trishulbyneravana123@gmail.com'],
    ['Adithya', 'adithya_admin', 'adithyapy23@gmail.com']
  ];
  const now = new Date().toISOString().slice(0, 19);
  let defaultHash = null;
  const getDefaultHash = () => {
    if (!defaultHash) {
      defaultHash = hashPassword(PRESET_ADMIN_PASSWORD);
    }
    return defaultHash;
  };

  for (const [fullName, baseUsername, email] of admins) {
    const existing = await db.get('SELECT id, role, active, password_hash FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    if (existing) {
      if (verifyPassword('admin123', existing.password_hash)) {
        await db.run("UPDATE users SET role = 'ADMIN', active = 1, password_hash = ? WHERE id = ?", [getDefaultHash(), existing.id]);
      } else if (existing.role !== 'ADMIN' || Number(existing.active) !== 1) {
        await db.run("UPDATE users SET role = 'ADMIN', active = 1 WHERE id = ?", [existing.id]);
      }
    } else {
      let candidate = baseUsername;
      let suffix = 1;
      while (await db.get('SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [candidate])) {
        suffix += 1;
        candidate = `${baseUsername}${suffix}`;
      }
      await db.insert(
        'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, created_at) VALUES (?, ?, NULL, ?, ?, ?, 1, ?)',
        [fullName, candidate, email, getDefaultHash(), 'ADMIN', now]
      );
    }
  }
}

async function isPostgresReady(db) {
  try {
    const catalogTitles = EXAM_CATALOG.map((e) => e.title);
    const titlePlaceholders = catalogTitles.map(() => '?').join(', ');
    const row = await db.get(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'ADMIN' AND active = 1 AND token_version >= 1 AND needs_password_setup >= 0 AND LOWER(email) IN (?, ?, ?)) AS valid_admins,
         (SELECT COUNT(*) FROM users WHERE role = 'ADMIN' AND LOWER(email) NOT IN (?, ?, ?)) AS extra_admins,
         (SELECT COUNT(*) FROM exams WHERE (starts_at IS NULL OR starts_at <> '') AND (ends_at IS NULL OR ends_at <> '') AND title IN (${titlePlaceholders})) AS catalog_exams,
         (SELECT COUNT(*) FROM exam_attempts) AS attempts_table_ok,
         (SELECT COUNT(*) FROM arena_sessions) AS arena_sessions_ok,
         (SELECT COUNT(*) FROM arena_scores) AS arena_scores_ok,
         (SELECT COUNT(*) FROM arena_profiles) AS arena_profiles_ok,
         (SELECT COUNT(*) FROM results WHERE passing_marks IS NULL OR passing_marks >= 0) AS results_col_ok,
         (SELECT COUNT(*) FROM (
           SELECT e.id
           FROM exams e
           JOIN questions q ON q.exam_id = e.id
           WHERE e.title IN (${titlePlaceholders})
           GROUP BY e.id
           HAVING COUNT(q.id) >= 25
         ) ready_exams) AS ready_catalog_exams`,
      [...AUTHORIZED_ADMIN_EMAILS, ...AUTHORIZED_ADMIN_EMAILS, ...catalogTitles, ...catalogTitles]
    );
    return Boolean(
      row
      && Number(row.valid_admins) === AUTHORIZED_ADMIN_EMAILS.length
      && Number(row.extra_admins) === 0
      && Number(row.catalog_exams) === EXAM_CATALOG.length
      && Number(row.ready_catalog_exams) === EXAM_CATALOG.length
    );
  } catch {
    return false;
  }
}

let cachedInitPromise = null;

async function getDb() {
  if (!cachedInitPromise) {
    cachedInitPromise = (async () => {
      const usePostgres = Boolean(process.env.DATABASE_URL) && !process.env.DB_PATH;
      const db = usePostgres ? createPostgresAdapter(process.env.DATABASE_URL) : createSqliteAdapter();
      if (db.isPostgres) {
        // Skip schema DDL + sync round-trips on already-provisioned production cold starts.
        if (!(await isPostgresReady(db))) {
          await initPostgresSchema(db);
          await seedIfEmpty(db);
          await syncAuthorizedAdmins(db);
          await syncDefaultExamBank(db);
        }
      } else {
        await initSqliteSchema(db);
        await seedIfEmpty(db);
        await syncAuthorizedAdmins(db);
        await syncDefaultExamBank(db);
      }
      return db;
    })().catch((err) => {
      cachedInitPromise = null;
      throw err;
    });
  }
  return cachedInitPromise;
}

module.exports = { getDb, AUTHORIZED_ADMIN_EMAILS, isAuthorizedAdminEmail };
