const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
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

let cachedDb = null;

function resolveDbPath() {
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

function ensureColumnExists(db, tableName, columnName, columnDef) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const found = cols.some((c) => String(c.name).toLowerCase() === columnName.toLowerCase());
  if (!found) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

function initializeSchema(db) {
  db.exec(`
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

  ensureColumnExists(db, 'exams', 'allow_multiple_attempts', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumnExists(db, 'users', 'usn', 'TEXT COLLATE NOCASE');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_usn ON users(usn COLLATE NOCASE) WHERE usn IS NOT NULL;');
}

function seedIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (row && row.cnt > 0) {
    return;
  }

  const now = new Date().toISOString().slice(0, 19);
  const insertUser = db.prepare(
    'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
  );
  const insertExam = db.prepare(
    'INSERT INTO exams (title, description, subject, duration_minutes, total_marks, passing_marks, is_published, allow_multiple_attempts, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insertQuestion = db.prepare(
    'INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insertResult = db.prepare(
    'INSERT INTO results (exam_id, student_id, score, total_marks, percentage, correct_count, wrong_count, unanswered_count, passed, time_taken_seconds, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insertAnswer = db.prepare(
    'INSERT INTO student_answers (result_id, question_id, selected_option, is_correct) VALUES (?, ?, ?, ?)'
  );

  db.exec('BEGIN');
  try {
    const adminPassHash = hashPassword(PRESET_ADMIN_PASSWORD);
    const adminId = Number(insertUser.run('Meghan', 'meghan_admin', null, 'meghan.dc19@gmail.com', adminPassHash, 'ADMIN', now).lastInsertRowid);
    insertUser.run('Trishul', 'trishul_admin', null, 'trishulbyneravana123@gmail.com', adminPassHash, 'ADMIN', now);
    insertUser.run('Adithya', 'adithya_admin', null, 'adithyapy23@gmail.com', adminPassHash, 'ADMIN', now);
    const aliceId = Number(insertUser.run('Alice Johnson', 'alice', '1MS22CS001', 'alice@student.edu', hashPassword('student123'), 'STUDENT', now).lastInsertRowid);
    const bobId = Number(insertUser.run('Bob Martinez', 'bob', '1MS22CS002', 'bob@student.edu', hashPassword('student123'), 'STUDENT', now).lastInsertRowid);

    const javaExamId = Number(insertExam.run(
      'Core Java & OOP Fundamentals',
      'Evaluates understanding of Java 17 syntax, object-oriented principles, collections, and exception handling.',
      'Java Programming', 15, 50, 30, 1, 0, adminId, now
    ).lastInsertRowid);

    const javaQIds = [
      Number(insertQuestion.run(javaExamId, 'Which keyword prevents a Java class from being subclassed?', 'static', 'final', 'abstract', 'sealed', 'B', 10, 'Declaring a class as final prevents inheritance by any subclass.', now).lastInsertRowid),
      Number(insertQuestion.run(javaExamId, 'Which collection guarantees unique elements while maintaining insertion order?', 'HashSet', 'TreeSet', 'LinkedHashSet', 'ArrayList', 'C', 10, 'LinkedHashSet maintains a doubly-linked list across entries to preserve insertion order.', now).lastInsertRowid),
      Number(insertQuestion.run(javaExamId, 'In Java, what happens when a checked exception is not caught in a method?', 'It compiles and fails at runtime', 'The method must declare it using the throws keyword', 'The JVM automatically suppresses it', 'It converts into an Error', 'B', 10, 'Checked exceptions must either be handled with try-catch or declared in the method signature.', now).lastInsertRowid),
      Number(insertQuestion.run(javaExamId, 'Which interface provides natural ordering for objects via compareTo()?', 'Comparator', 'Comparable', 'Iterable', 'Serializable', 'B', 10, 'java.lang.Comparable defines int compareTo(T o) for natural ordering.', now).lastInsertRowid),
      Number(insertQuestion.run(javaExamId, 'Which Java 17 feature lets you declare immutable data carrier classes concisely?', 'record', 'enum', 'var', 'interface', 'A', 10, 'Java records generate constructors, accessors, equals, hashCode, and toString automatically.', now).lastInsertRowid)
    ];

    const sqlExamId = Number(insertExam.run(
      'SQL & Relational Database Design',
      'Tests relational algebra, normalization, joins, indexing, and JDBC PreparedStatement safety.',
      'Database Systems', 10, 50, 30, 1, 1, adminId, now
    ).lastInsertRowid);

    const sqlQIds = [
      Number(insertQuestion.run(sqlExamId, 'Which SQL clause filters grouped rows after aggregation?', 'WHERE', 'ORDER BY', 'HAVING', 'GROUP BY', 'C', 10, 'HAVING filters groups created by GROUP BY, whereas WHERE filters individual rows first.', now).lastInsertRowid),
      Number(insertQuestion.run(sqlExamId, 'Why is PreparedStatement preferred over Statement in JDBC?', 'It eliminates the need for database drivers', 'It prevents SQL injection by separating SQL structure from parameters', 'It automatically creates database tables', 'It bypasses transaction locks', 'B', 10, 'Parameterized queries bind user input safely instead of concatenating SQL strings.', now).lastInsertRowid),
      Number(insertQuestion.run(sqlExamId, 'Which normal form eliminates transitive dependencies of non-key attributes?', 'First Normal Form (1NF)', 'Second Normal Form (2NF)', 'Third Normal Form (3NF)', 'Unnormalized Form', 'C', 10, '3NF requires 2NF and ensures no non-prime attribute depends transitively on a candidate key.', now).lastInsertRowid),
      Number(insertQuestion.run(sqlExamId, 'Which JOIN returns all rows from the left table and matched rows from the right table?', 'INNER JOIN', 'LEFT OUTER JOIN', 'CROSS JOIN', 'SELF JOIN', 'B', 10, 'LEFT OUTER JOIN preserves unmatched rows from the left table with NULLs for right-side columns.', now).lastInsertRowid),
      Number(insertQuestion.run(sqlExamId, 'What does ON DELETE CASCADE do on a foreign key constraint?', 'Blocks deletion of parent rows', 'Sets child foreign keys to NULL', 'Automatically deletes referencing child rows when the parent row is deleted', 'Duplicates the parent row', 'C', 10, 'ON DELETE CASCADE propagates deletion from parent records to dependent child records.', now).lastInsertRowid)
    ];

    const dsaExamId = Number(insertExam.run(
      'Data Structures & Algorithms',
      'Assesses time complexity, stacks, queues, trees, and searching/sorting algorithms.',
      'Computer Science', 15, 50, 30, 1, 1, adminId, now
    ).lastInsertRowid);

    insertQuestion.run(dsaExamId, 'What is the worst-case time complexity of binary search on a sorted array of size n?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'B', 10, 'Binary search halves the search interval on each comparison.', now);
    insertQuestion.run(dsaExamId, 'Which data structure operates in Last-In, First-Out (LIFO) order?', 'Queue', 'Stack', 'Min-Heap', 'Graph', 'B', 10, 'A Stack pushes and pops elements from the top in LIFO order.', now);
    insertQuestion.run(dsaExamId, 'Which tree traversal visits nodes in sorted ascending order for a Binary Search Tree?', 'Preorder', 'Inorder', 'Postorder', 'Level-order', 'B', 10, 'Inorder traversal (Left -> Root -> Right) yields ascending keys in a BST.', now);
    insertQuestion.run(dsaExamId, 'Which sorting algorithm has guaranteed O(n log n) worst-case time complexity?', 'Quick Sort', 'Bubble Sort', 'Merge Sort', 'Insertion Sort', 'C', 10, 'Merge Sort always splits and merges in O(n log n) even on adversarial inputs.', now);
    insertQuestion.run(dsaExamId, 'What is the average lookup time complexity of a well-sized hash table?', 'O(1)', 'O(log n)', 'O(n)', 'O(n^2)', 'A', 10, 'With a good hash function and low load factor, hash table lookups take O(1) expected time.', now);

    const draftExamId = Number(insertExam.run(
      'Software Engineering & Testing',
      'Draft assessment covering SDLC models, unit testing, and clean architecture.',
      'Software Engineering', 10, 20, 12, 0, 0, adminId, now
    ).lastInsertRowid);

    insertQuestion.run(draftExamId, 'Which testing level verifies individual classes or methods in isolation?', 'System Testing', 'Unit Testing', 'Acceptance Testing', 'Regression Testing', 'B', 10, 'Unit tests validate small isolated units such as services and utility methods.', now);
    insertQuestion.run(draftExamId, 'Which SOLID principle states that classes should be open for extension but closed for modification?', 'Single Responsibility', 'Open-Closed Principle', 'Liskov Substitution', 'Dependency Inversion', 'B', 10, 'The Open-Closed Principle encourages extending behavior via abstraction without altering existing code.', now);

    const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 19);
    const oneDayAgo = new Date(Date.now() - 86400000).toISOString().slice(0, 19);

    const r1 = Number(insertResult.run(javaExamId, aliceId, 40, 50, 80.0, 4, 1, 0, 1, 412, twoDaysAgo).lastInsertRowid);
    ['B', 'C', 'B', 'A', 'A'].forEach((opt, i) => {
      insertAnswer.run(r1, javaQIds[i], opt, i === 3 ? 0 : 1);
    });

    const r2 = Number(insertResult.run(sqlExamId, bobId, 30, 50, 60.0, 3, 2, 0, 1, 365, oneDayAgo).lastInsertRowid);
    ['C', 'B', 'A', 'B', 'D'].forEach((opt, i) => {
      insertAnswer.run(r2, sqlQIds[i], opt, i === 2 || i === 4 ? 0 : 1);
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function syncAuthorizedAdmins(db) {
  // Demote any non-allowlisted admin accounts, and disable the legacy demo admin@examportal.edu account
  db.prepare(`
    UPDATE users
    SET role = 'STUDENT',
        active = CASE WHEN LOWER(email) = 'admin@examportal.edu' THEN 0 ELSE active END
    WHERE role = 'ADMIN' AND LOWER(email) NOT IN (?, ?, ?)
  `).run(AUTHORIZED_ADMIN_EMAILS[0], AUTHORIZED_ADMIN_EMAILS[1], AUTHORIZED_ADMIN_EMAILS[2]);

  const admins = [
    ['Meghan', 'meghan_admin', 'meghan.dc19@gmail.com'],
    ['Trishul', 'trishul_admin', 'trishulbyneravana123@gmail.com'],
    ['Adithya', 'adithya_admin', 'adithyapy23@gmail.com']
  ];
  const now = new Date().toISOString().slice(0, 19);
  const defaultHash = hashPassword(PRESET_ADMIN_PASSWORD);
  const findByEmail = db.prepare('SELECT id, password_hash FROM users WHERE LOWER(email) = ? LIMIT 1');
  const promote = db.prepare("UPDATE users SET role = 'ADMIN', active = 1 WHERE id = ?");
  const promoteWithHash = db.prepare("UPDATE users SET role = 'ADMIN', active = 1, password_hash = ? WHERE id = ?");
  const checkUser = db.prepare('SELECT 1 FROM users WHERE username = ? LIMIT 1');
  const insertAdmin = db.prepare(
    'INSERT INTO users (full_name, username, usn, email, password_hash, role, active, created_at) VALUES (?, ?, NULL, ?, ?, ?, 1, ?)'
  );

  for (const [fullName, baseUsername, email] of admins) {
    const existing = findByEmail.get(email);
    if (existing) {
      if (verifyPassword('admin123', existing.password_hash)) {
        promoteWithHash.run(defaultHash, existing.id);
      } else {
        promote.run(existing.id);
      }
    } else {
      let candidate = baseUsername;
      let suffix = 1;
      while (checkUser.get(candidate)) {
        suffix += 1;
        candidate = `${baseUsername}${suffix}`;
      }
      insertAdmin.run(fullName, candidate, email, defaultHash, 'ADMIN', now);
    }
  }
}

function getDb() {
  if (cachedDb) {
    return cachedDb;
  }
  const dbPath = resolveDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  initializeSchema(db);
  seedIfEmpty(db);
  syncAuthorizedAdmins(db);
  cachedDb = db;
  return cachedDb;
}

module.exports = { getDb, AUTHORIZED_ADMIN_EMAILS, isAuthorizedAdminEmail };
