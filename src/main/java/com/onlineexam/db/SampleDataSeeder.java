package com.onlineexam.db;

import com.onlineexam.service.AuthService;
import com.onlineexam.service.PasswordHasher;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Seeds sample users, exams, questions, and historical results on first database creation.
 */
public final class SampleDataSeeder {

    private SampleDataSeeder() {
    }

    public static void seedIfEmpty(Connection conn) throws SQLException {
        if (hasUsers(conn)) {
            return;
        }

        boolean previousAutoCommit = conn.getAutoCommit();
        conn.setAutoCommit(false);
        try {
            String now = LocalDateTime.now().toString();
            String adminPassHash = PasswordHasher.hash("J@va4all0fyou");
            int adminId = insertUser(conn, "Meghan", "meghan_admin", null, "meghan.dc19@gmail.com",
                    adminPassHash, "ADMIN", now);
            insertUser(conn, "Trishul", "trishul_admin", null, "trishulbyneravana123@gmail.com",
                    adminPassHash, "ADMIN", now);
            insertUser(conn, "Adithya", "adithya_admin", null, "adithyapy23@gmail.com",
                    adminPassHash, "ADMIN", now);
            int aliceId = insertUser(conn, "Alice Johnson", "alice", "1MS22CS001", "alice@student.edu",
                    PasswordHasher.hash("student123"), "STUDENT", now);
            int bobId = insertUser(conn, "Bob Martinez", "bob", "1MS22CS002", "bob@student.edu",
                    PasswordHasher.hash("student123"), "STUDENT", now);

            Map<String, Integer> seededExamIds = new HashMap<>();
            Map<Integer, List<Integer>> seededQuestionIds = new HashMap<>();

            for (ExamCatalog.ExamSeed examSeed : ExamCatalog.getExams()) {
                int totalMarks = examSeed.questions().stream().mapToInt(ExamCatalog.QuestionSeed::marks).sum();
                int examId = insertExam(conn,
                        examSeed.title(),
                        examSeed.description(),
                        examSeed.subject(),
                        examSeed.durationMinutes(),
                        totalMarks,
                        examSeed.passingMarks(),
                        examSeed.published(),
                        examSeed.allowMultipleAttempts(),
                        adminId,
                        now);
                seededExamIds.put(examSeed.title(), examId);
                List<Integer> qIds = new ArrayList<>();
                for (ExamCatalog.QuestionSeed qSeed : examSeed.questions()) {
                    qIds.add(insertQuestion(conn, examId,
                            qSeed.text(), qSeed.a(), qSeed.b(), qSeed.c(), qSeed.d(),
                            qSeed.correctOption(), qSeed.marks(), qSeed.explanation(), now));
                }
                seededQuestionIds.put(examId, qIds);
            }

            int javaExamId = seededExamIds.get("Core Java & OOP Fundamentals");
            List<Integer> javaQuestions = seededQuestionIds.get(javaExamId).subList(0, 5);
            int sqlExamId = seededExamIds.get("SQL & Relational Database Design");
            List<Integer> sqlQuestions = seededQuestionIds.get(sqlExamId).subList(0, 5);

            // Sample historical attempts so dashboards immediately showcase analytics
            seedSampleResult(conn, javaExamId, aliceId, 40, 50, 80.0, 4, 1, 0, true, 412,
                    LocalDateTime.now().minusDays(2).toString(),
                    javaQuestions, List.of("B", "C", "B", "A", "A"), List.of(true, true, true, false, true));

            seedSampleResult(conn, sqlExamId, bobId, 30, 50, 60.0, 3, 2, 0, true, 365,
                    LocalDateTime.now().minusDays(1).toString(),
                    sqlQuestions, List.of("C", "B", "A", "B", "D"), List.of(true, true, false, true, false));

            conn.commit();
        } catch (SQLException ex) {
            conn.rollback();
            throw ex;
        } finally {
            conn.setAutoCommit(previousAutoCommit);
        }
    }

    public static void syncDefaultExamBank(Connection conn) throws SQLException {
        Integer adminId = null;
        try (PreparedStatement ps = conn.prepareStatement(
                "SELECT id FROM users WHERE role = 'ADMIN' AND active = 1 ORDER BY id ASC LIMIT 1");
             ResultSet rs = ps.executeQuery()) {
            if (rs.next()) {
                adminId = rs.getInt(1);
            }
        }
        if (adminId == null) {
            return;
        }

        Map<String, Integer> existingExams = new HashMap<>();
        Map<Integer, Integer> existingPassingMarks = new HashMap<>();
        try (PreparedStatement ps = conn.prepareStatement("SELECT id, title, passing_marks FROM exams");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                int id = rs.getInt("id");
                existingExams.put(rs.getString("title"), id);
                existingPassingMarks.put(id, rs.getInt("passing_marks"));
            }
        }

        Map<Integer, Set<String>> existingQuestions = new HashMap<>();
        try (PreparedStatement ps = conn.prepareStatement("SELECT exam_id, question_text FROM questions");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                existingQuestions.computeIfAbsent(rs.getInt("exam_id"), k -> new HashSet<>())
                        .add(rs.getString("question_text"));
            }
        }

        boolean previousAutoCommit = conn.getAutoCommit();
        conn.setAutoCommit(false);
        try {
            String now = LocalDateTime.now().toString();
            for (ExamCatalog.ExamSeed examSeed : ExamCatalog.getExams()) {
                Integer examId = existingExams.get(examSeed.title());
                boolean newlyCreated = (examId == null);
                if (newlyCreated) {
                    int totalMarks = examSeed.questions().stream().mapToInt(ExamCatalog.QuestionSeed::marks).sum();
                    examId = insertExam(conn,
                            examSeed.title(),
                            examSeed.description(),
                            examSeed.subject(),
                            examSeed.durationMinutes(),
                            totalMarks,
                            examSeed.passingMarks(),
                            examSeed.published(),
                            examSeed.allowMultipleAttempts(),
                            adminId,
                            now);
                }

                Set<String> presentTexts = existingQuestions.getOrDefault(examId, Set.of());
                int insertedCount = 0;
                for (ExamCatalog.QuestionSeed qSeed : examSeed.questions()) {
                    if (!presentTexts.contains(qSeed.text())) {
                        insertQuestion(conn, examId,
                                qSeed.text(), qSeed.a(), qSeed.b(), qSeed.c(), qSeed.d(),
                                qSeed.correctOption(), qSeed.marks(), qSeed.explanation(), now);
                        insertedCount++;
                    }
                }

                if (!newlyCreated && insertedCount > 0) {
                    int oldPass = existingPassingMarks.getOrDefault(examId, 0);
                    int nextPass = oldPass <= 30 ? examSeed.passingMarks() : oldPass;
                    try (PreparedStatement upd = conn.prepareStatement(
                            "UPDATE exams SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0), "
                                    + "duration_minutes = ?, passing_marks = ? WHERE id = ?")) {
                        upd.setInt(1, examId);
                        upd.setInt(2, examSeed.durationMinutes());
                        upd.setInt(3, nextPass);
                        upd.setInt(4, examId);
                        upd.executeUpdate();
                    }
                }
            }
            conn.commit();
        } catch (SQLException ex) {
            conn.rollback();
            throw ex;
        } finally {
            conn.setAutoCommit(previousAutoCommit);
        }
    }

    public static void syncAuthorizedAdmins(Connection conn) throws SQLException {
        // Demote any non-allowlisted admin accounts, and disable the legacy demo admin@examportal.edu account
        try (PreparedStatement ps = conn.prepareStatement(
                "UPDATE users SET role = 'STUDENT', active = CASE WHEN LOWER(email) = 'admin@examportal.edu' THEN 0 ELSE active END "
                        + "WHERE role = 'ADMIN' AND LOWER(email) NOT IN (?, ?, ?)")) {
            ps.setString(1, AuthService.AUTHORIZED_ADMIN_EMAILS.get(0));
            ps.setString(2, AuthService.AUTHORIZED_ADMIN_EMAILS.get(1));
            ps.setString(3, AuthService.AUTHORIZED_ADMIN_EMAILS.get(2));
            ps.executeUpdate();
        }

        String[][] admins = {
                {"Meghan", "meghan_admin", "meghan.dc19@gmail.com"},
                {"Trishul", "trishul_admin", "trishulbyneravana123@gmail.com"},
                {"Adithya", "adithya_admin", "adithyapy23@gmail.com"}
        };
        String now = LocalDateTime.now().toString();
        String defaultHash = PasswordHasher.hash("J@va4all0fyou");

        for (String[] spec : admins) {
            String fullName = spec[0];
            String baseUsername = spec[1];
            String email = spec[2].toLowerCase(Locale.ROOT);

            Integer existingId = null;
            String existingHash = null;
            try (PreparedStatement find = conn.prepareStatement("SELECT id, password_hash FROM users WHERE LOWER(email) = ? LIMIT 1")) {
                find.setString(1, email);
                try (ResultSet rs = find.executeQuery()) {
                    if (rs.next()) {
                        existingId = rs.getInt(1);
                        existingHash = rs.getString(2);
                    }
                }
            }

            if (existingId != null) {
                boolean wasLegacyDefault = PasswordHasher.verify("admin123", existingHash);
                if (wasLegacyDefault) {
                    try (PreparedStatement promote = conn.prepareStatement(
                            "UPDATE users SET role = 'ADMIN', active = 1, password_hash = ? WHERE id = ?")) {
                        promote.setString(1, defaultHash);
                        promote.setInt(2, existingId);
                        promote.executeUpdate();
                    }
                } else {
                    try (PreparedStatement promote = conn.prepareStatement(
                            "UPDATE users SET role = 'ADMIN', active = 1 WHERE id = ?")) {
                        promote.setInt(1, existingId);
                        promote.executeUpdate();
                    }
                }
            } else {
                String candidate = baseUsername;
                int suffix = 1;
                while (usernameExists(conn, candidate)) {
                    suffix++;
                    candidate = baseUsername + suffix;
                }
                insertUser(conn, fullName, candidate, null, email, defaultHash, "ADMIN", now);
            }
        }
    }

    private static boolean usernameExists(Connection conn, String username) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("SELECT 1 FROM users WHERE username = ? LIMIT 1")) {
            ps.setString(1, username);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    private static boolean hasUsers(Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("SELECT COUNT(*) FROM users");
             ResultSet rs = ps.executeQuery()) {
            return rs.next() && rs.getInt(1) > 0;
        }
    }

    private static int insertUser(Connection conn, String fullName, String username, String usn, String email,
                                  String passwordHash, String role, String createdAt) throws SQLException {
        String sql = "INSERT INTO users (full_name, username, usn, email, password_hash, role, active, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, 1, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, fullName);
            ps.setString(2, username);
            if (usn == null || usn.isBlank()) {
                ps.setNull(3, Types.VARCHAR);
            } else {
                ps.setString(3, usn.trim().toUpperCase());
            }
            ps.setString(4, email);
            ps.setString(5, passwordHash);
            ps.setString(6, role);
            ps.setString(7, createdAt);
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                keys.next();
                return keys.getInt(1);
            }
        }
    }

    private static int insertExam(Connection conn, String title, String description, String subject,
                                  int durationMinutes, int totalMarks, int passingMarks,
                                  boolean published, boolean allowMultipleAttempts,
                                  int createdBy, String createdAt) throws SQLException {
        String sql = "INSERT INTO exams (title, description, subject, duration_minutes, total_marks, passing_marks, "
                + "is_published, allow_multiple_attempts, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, title);
            ps.setString(2, description);
            ps.setString(3, subject);
            ps.setInt(4, durationMinutes);
            ps.setInt(5, totalMarks);
            ps.setInt(6, passingMarks);
            ps.setInt(7, published ? 1 : 0);
            ps.setInt(8, allowMultipleAttempts ? 1 : 0);
            ps.setInt(9, createdBy);
            ps.setString(10, createdAt);
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                keys.next();
                return keys.getInt(1);
            }
        }
    }

    private static int insertQuestion(Connection conn, int examId, String questionText,
                                      String optA, String optB, String optC, String optD,
                                      String correctOption, int marks, String explanation,
                                      String createdAt) throws SQLException {
        String sql = "INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, "
                + "correct_option, marks, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setInt(1, examId);
            ps.setString(2, questionText);
            ps.setString(3, optA);
            ps.setString(4, optB);
            ps.setString(5, optC);
            ps.setString(6, optD);
            ps.setString(7, correctOption);
            ps.setInt(8, marks);
            ps.setString(9, explanation);
            ps.setString(10, createdAt);
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                keys.next();
                return keys.getInt(1);
            }
        }
    }

    private static void seedSampleResult(Connection conn, int examId, int studentId,
                                         int score, int totalMarks, double percentage,
                                         int correctCount, int wrongCount, int unansweredCount,
                                         boolean passed, int timeTakenSeconds, String submittedAt,
                                         List<Integer> questionIds, List<String> selectedOptions,
                                         List<Boolean> correctness) throws SQLException {
        String resultSql = "INSERT INTO results (exam_id, student_id, score, total_marks, percentage, "
                + "correct_count, wrong_count, unanswered_count, passed, time_taken_seconds, submitted_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        int resultId;
        try (PreparedStatement ps = conn.prepareStatement(resultSql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setInt(1, examId);
            ps.setInt(2, studentId);
            ps.setInt(3, score);
            ps.setInt(4, totalMarks);
            ps.setDouble(5, percentage);
            ps.setInt(6, correctCount);
            ps.setInt(7, wrongCount);
            ps.setInt(8, unansweredCount);
            ps.setInt(9, passed ? 1 : 0);
            ps.setInt(10, timeTakenSeconds);
            ps.setString(11, submittedAt);
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                keys.next();
                resultId = keys.getInt(1);
            }
        }

        String ansSql = "INSERT INTO student_answers (result_id, question_id, selected_option, is_correct) VALUES (?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(ansSql)) {
            for (int i = 0; i < questionIds.size(); i++) {
                ps.setInt(1, resultId);
                ps.setInt(2, questionIds.get(i));
                ps.setString(3, selectedOptions.get(i));
                ps.setInt(4, correctness.get(i) ? 1 : 0);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }
}
