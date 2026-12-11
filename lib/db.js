const fs = require('node:fs');
const path = require('node:path');
const { hashPassword, verifyPassword } = require('./crypto');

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
      created_at TEXT NOT NULL
    )`,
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
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL
    )`,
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
      percentage DOUBLE PRECISION NOT NULL,
      correct_count INTEGER NOT NULL,
      wrong_count INTEGER NOT NULL,
      unanswered_count INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS student_answers (
      id SERIAL PRIMARY KEY,
      result_id INTEGER NOT NULL REFERENCES results(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      selected_option TEXT CHECK (selected_option IS NULL OR selected_option IN ('A', 'B', 'C', 'D')),
      is_correct INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id)`,
    `CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id)`,
    `CREATE INDEX IF NOT EXISTS idx_results_exam ON results(exam_id)`,
    `CREATE INDEX IF NOT EXISTS idx_answers_result ON student_answers(result_id)`
  ];

  for (const stmt of statements) {
    await db.exec(stmt);
  }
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

    CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id);
    CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id);
    CREATE INDEX IF NOT EXISTS idx_results_exam ON results(exam_id);
    CREATE INDEX IF NOT EXISTS idx_answers_result ON student_answers(result_id);
  `);

  await ensureSqliteColumn(db, 'exams', 'allow_multiple_attempts', 'INTEGER NOT NULL DEFAULT 1');
  await ensureSqliteColumn(db, 'users', 'usn', 'TEXT COLLATE NOCASE');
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

  const javaExamId = await db.insert(insertExamSql, [
    'Core Java & OOP Fundamentals',
    'Evaluates understanding of Java 17 syntax, object-oriented principles, collections, and exception handling.',
    'Java Programming', 15, 50, 30, 1, 0, adminId, now
  ]);

  const javaQIds = [
    await db.insert(insertQuestionSql, [javaExamId, 'Which keyword prevents a Java class from being subclassed?', 'static', 'final', 'abstract', 'sealed', 'B', 10, 'Declaring a class as final prevents inheritance by any subclass.', now]),
    await db.insert(insertQuestionSql, [javaExamId, 'Which collection guarantees unique elements while maintaining insertion order?', 'HashSet', 'TreeSet', 'LinkedHashSet', 'ArrayList', 'C', 10, 'LinkedHashSet maintains a doubly-linked list across entries to preserve insertion order.', now]),
    await db.insert(insertQuestionSql, [javaExamId, 'In Java, what happens when a checked exception is not caught in a method?', 'It compiles and fails at runtime', 'The method must declare it using the throws keyword', 'The JVM automatically suppresses it', 'It converts into an Error', 'B', 10, 'Checked exceptions must either be handled with try-catch or declared in the method signature.', now]),
    await db.insert(insertQuestionSql, [javaExamId, 'Which interface provides natural ordering for objects via compareTo()?', 'Comparator', 'Comparable', 'Iterable', 'Serializable', 'B', 10, 'java.lang.Comparable defines int compareTo(T o) for natural ordering.', now]),
    await db.insert(insertQuestionSql, [javaExamId, 'Which Java 17 feature lets you declare immutable data carrier classes concisely?', 'record', 'enum', 'var', 'interface', 'A', 10, 'Java records generate constructors, accessors, equals, hashCode, and toString automatically.', now])
  ];

  const sqlExamId = await db.insert(insertExamSql, [
    'SQL & Relational Database Design',
    'Tests relational algebra, normalization, joins, indexing, and JDBC PreparedStatement safety.',
    'Database Systems', 10, 50, 30, 1, 1, adminId, now
  ]);

  const sqlQIds = [
    await db.insert(insertQuestionSql, [sqlExamId, 'Which SQL clause filters grouped rows after aggregation?', 'WHERE', 'ORDER BY', 'HAVING', 'GROUP BY', 'C', 10, 'HAVING filters groups created by GROUP BY, whereas WHERE filters individual rows first.', now]),
    await db.insert(insertQuestionSql, [sqlExamId, 'Why is PreparedStatement preferred over Statement in JDBC?', 'It eliminates the need for database drivers', 'It prevents SQL injection by separating SQL structure from parameters', 'It automatically creates database tables', 'It bypasses transaction locks', 'B', 10, 'Parameterized queries bind user input safely instead of concatenating SQL strings.', now]),
    await db.insert(insertQuestionSql, [sqlExamId, 'Which normal form eliminates transitive dependencies of non-key attributes?', 'First Normal Form (1NF)', 'Second Normal Form (2NF)', 'Third Normal Form (3NF)', 'Unnormalized Form', 'C', 10, '3NF requires 2NF and ensures no non-prime attribute depends transitively on a candidate key.', now]),
    await db.insert(insertQuestionSql, [sqlExamId, 'Which JOIN returns all rows from the left table and matched rows from the right table?', 'INNER JOIN', 'LEFT OUTER JOIN', 'CROSS JOIN', 'SELF JOIN', 'B', 10, 'LEFT OUTER JOIN preserves unmatched rows from the left table with NULLs for right-side columns.', now]),
    await db.insert(insertQuestionSql, [sqlExamId, 'What does ON DELETE CASCADE do on a foreign key constraint?', 'Blocks deletion of parent rows', 'Sets child foreign keys to NULL', 'Automatically deletes referencing child rows when the parent row is deleted', 'Duplicates the parent row', 'C', 10, 'ON DELETE CASCADE propagates deletion from parent records to dependent child records.', now])
  ];

  const dsaExamId = await db.insert(insertExamSql, [
    'Data Structures & Algorithms',
    'Assesses time complexity, stacks, queues, trees, and searching/sorting algorithms.',
    'Computer Science', 15, 50, 30, 1, 1, adminId, now
  ]);

  await db.insert(insertQuestionSql, [dsaExamId, 'What is the worst-case time complexity of binary search on a sorted array of size n?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'B', 10, 'Binary search halves the search interval on each comparison.', now]);
  await db.insert(insertQuestionSql, [dsaExamId, 'Which data structure operates in Last-In, First-Out (LIFO) order?', 'Queue', 'Stack', 'Min-Heap', 'Graph', 'B', 10, 'A Stack pushes and pops elements from the top in LIFO order.', now]);
  await db.insert(insertQuestionSql, [dsaExamId, 'Which tree traversal visits nodes in sorted ascending order for a Binary Search Tree?', 'Preorder', 'Inorder', 'Postorder', 'Level-order', 'B', 10, 'Inorder traversal (Left -> Root -> Right) yields ascending keys in a BST.', now]);
  await db.insert(insertQuestionSql, [dsaExamId, 'Which sorting algorithm has guaranteed O(n log n) worst-case time complexity?', 'Quick Sort', 'Bubble Sort', 'Merge Sort', 'Insertion Sort', 'C', 10, 'Merge Sort always splits and merges in O(n log n) even on adversarial inputs.', now]);
  await db.insert(insertQuestionSql, [dsaExamId, 'What is the average lookup time complexity of a well-sized hash table?', 'O(1)', 'O(log n)', 'O(n)', 'O(n^2)', 'A', 10, 'With a good hash function and low load factor, hash table lookups take O(1) expected time.', now]);

  const draftExamId = await db.insert(insertExamSql, [
    'Software Engineering & Testing',
    'Draft assessment covering SDLC models, unit testing, and clean architecture.',
    'Software Engineering', 10, 20, 12, 0, 0, adminId, now
  ]);

  await db.insert(insertQuestionSql, [draftExamId, 'Which testing level verifies individual classes or methods in isolation?', 'System Testing', 'Unit Testing', 'Acceptance Testing', 'Regression Testing', 'B', 10, 'Unit tests validate small isolated units such as services and utility methods.', now]);
  await db.insert(insertQuestionSql, [draftExamId, 'Which SOLID principle states that classes should be open for extension but closed for modification?', 'Single Responsibility', 'Open-Closed Principle', 'Liskov Substitution', 'Dependency Inversion', 'B', 10, 'The Open-Closed Principle encourages extending behavior via abstraction without altering existing code.', now]);

  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 19);
  const oneDayAgo = new Date(Date.now() - 86400000).toISOString().slice(0, 19);

  const r1 = await db.insert(insertResultSql, [javaExamId, aliceId, 40, 50, 80.0, 4, 1, 0, 1, 412, twoDaysAgo]);
  const r1Opts = ['B', 'C', 'B', 'A', 'A'];
  for (let i = 0; i < javaQIds.length; i += 1) {
    await db.insert(insertAnswerSql, [r1, javaQIds[i], r1Opts[i], i === 3 ? 0 : 1]);
  }

  const r2 = await db.insert(insertResultSql, [sqlExamId, bobId, 30, 50, 60.0, 3, 2, 0, 1, 365, oneDayAgo]);
  const r2Opts = ['C', 'B', 'A', 'B', 'D'];
  for (let i = 0; i < sqlQIds.length; i += 1) {
    await db.insert(insertAnswerSql, [r2, sqlQIds[i], r2Opts[i], i === 2 || i === 4 ? 0 : 1]);
  }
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
  const defaultHash = hashPassword(PRESET_ADMIN_PASSWORD);

  for (const [fullName, baseUsername, email] of admins) {
    const existing = await db.get('SELECT id, password_hash FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    if (existing) {
      if (verifyPassword('admin123', existing.password_hash)) {
        await db.run("UPDATE users SET role = 'ADMIN', active = 1, password_hash = ? WHERE id = ?", [defaultHash, existing.id]);
      } else {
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
        [fullName, candidate, email, defaultHash, 'ADMIN', now]
      );
    }
  }
}

let cachedInitPromise = null;

async function getDb() {
  if (!cachedInitPromise) {
    cachedInitPromise = (async () => {
      const usePostgres = Boolean(process.env.DATABASE_URL) && !process.env.DB_PATH;
      const db = usePostgres ? createPostgresAdapter(process.env.DATABASE_URL) : createSqliteAdapter();
      if (db.isPostgres) {
        await initPostgresSchema(db);
      } else {
        await initSqliteSchema(db);
      }
      await seedIfEmpty(db);
      await syncAuthorizedAdmins(db);
      return db;
    })().catch((err) => {
      cachedInitPromise = null;
      throw err;
    });
  }
  return cachedInitPromise;
}

module.exports = { getDb, AUTHORIZED_ADMIN_EMAILS, isAuthorizedAdminEmail };
