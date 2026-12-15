package com.onlineexam.db;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Initializes the relational SQLite schema on first launch.
 */
public final class SchemaInitializer {

    private SchemaInitializer() {
    }

    public static void createTables(Connection conn) throws SQLException {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("""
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
                    """);

            stmt.execute("""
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
                    """);

            stmt.execute("""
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
                    """);

            stmt.execute("""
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
                    """);

            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS student_answers (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        result_id INTEGER NOT NULL,
                        question_id INTEGER NOT NULL,
                        selected_option TEXT CHECK (selected_option IS NULL OR selected_option IN ('A', 'B', 'C', 'D')),
                        is_correct INTEGER NOT NULL,
                        FOREIGN KEY (result_id) REFERENCES results(id) ON DELETE CASCADE,
                        FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
                    );
                    """);

            stmt.execute("CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id);");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id);");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_results_exam ON results(exam_id);");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_answers_result ON student_answers(result_id);");

            ensureColumnExists(conn, "exams", "allow_multiple_attempts",
                    "INTEGER NOT NULL DEFAULT 1");
            ensureColumnExists(conn, "exams", "starts_at", "TEXT");
            ensureColumnExists(conn, "exams", "ends_at", "TEXT");
            ensureColumnExists(conn, "users", "usn", "TEXT COLLATE NOCASE");
            ensureColumnExists(conn, "users", "token_version", "INTEGER NOT NULL DEFAULT 1");
            ensureColumnExists(conn, "users", "needs_password_setup", "INTEGER NOT NULL DEFAULT 0");
            ensureColumnExists(conn, "results", "passing_marks", "INTEGER");
            stmt.execute("""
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
                    """);
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_attempts_student_exam ON exam_attempts(student_id, exam_id);");
            stmt.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_usn ON users(usn COLLATE NOCASE) WHERE usn IS NOT NULL;");

            stmt.execute("""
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
                    """);
            stmt.execute("""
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
                    """);
            stmt.execute("""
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
                    """);
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_arena_scores_student ON arena_scores(student_id, played_at);");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_arena_scores_game ON arena_scores(game_id, score);");
        }
    }

    private static void ensureColumnExists(Connection conn, String tableName, String columnName,
                                           String columnDefinition) throws SQLException {
        boolean found = false;
        try (Statement s = conn.createStatement();
             var rs = s.executeQuery("PRAGMA table_info(" + tableName + ")")) {
            while (rs.next()) {
                if (columnName.equalsIgnoreCase(rs.getString("name"))) {
                    found = true;
                    break;
                }
            }
        }
        if (!found) {
            try (Statement alter = conn.createStatement()) {
                alter.execute("ALTER TABLE " + tableName + " ADD COLUMN " + columnName + " " + columnDefinition);
            }
        }
    }
}
