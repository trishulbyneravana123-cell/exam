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
import java.util.List;
import java.util.Locale;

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

            // Exam 1: Core Java & OOP (Single Attempt Only)
            int javaExamId = insertExam(conn,
                    "Core Java & OOP Fundamentals",
                    "Evaluates understanding of Java 17 syntax, object-oriented principles, collections, and exception handling.",
                    "Java Programming",
                    15, 50, 30, true, false, adminId, now);

            List<Integer> javaQuestions = new ArrayList<>();
            javaQuestions.add(insertQuestion(conn, javaExamId,
                    "Which keyword prevents a Java class from being subclassed?",
                    "static", "final", "abstract", "sealed", "B", 10,
                    "Declaring a class as final prevents inheritance by any subclass.", now));
            javaQuestions.add(insertQuestion(conn, javaExamId,
                    "Which collection guarantees unique elements while maintaining insertion order?",
                    "HashSet", "TreeSet", "LinkedHashSet", "ArrayList", "C", 10,
                    "LinkedHashSet maintains a doubly-linked list across entries to preserve insertion order.", now));
            javaQuestions.add(insertQuestion(conn, javaExamId,
                    "In Java, what happens when a checked exception is not caught in a method?",
                    "It compiles and fails at runtime",
                    "The method must declare it using the throws keyword",
                    "The JVM automatically suppresses it",
                    "It converts into an Error", "B", 10,
                    "Checked exceptions must either be handled with try-catch or declared in the method signature.", now));
            javaQuestions.add(insertQuestion(conn, javaExamId,
                    "Which interface provides natural ordering for objects via compareTo()?",
                    "Comparator", "Comparable", "Iterable", "Serializable", "B", 10,
                    "java.lang.Comparable defines int compareTo(T o) for natural ordering.", now));
            javaQuestions.add(insertQuestion(conn, javaExamId,
                    "Which Java 17 feature lets you declare immutable data carrier classes concisely?",
                    "record", "enum", "var", "interface", "A", 10,
                    "Java records generate constructors, accessors, equals, hashCode, and toString automatically.", now));

            // Exam 2: SQL & Relational Databases (Multiple attempts allowed)
            int sqlExamId = insertExam(conn,
                    "SQL & Relational Database Design",
                    "Tests relational algebra, normalization, joins, indexing, and JDBC PreparedStatement safety.",
                    "Database Systems",
                    10, 50, 30, true, true, adminId, now);

            List<Integer> sqlQuestions = new ArrayList<>();
            sqlQuestions.add(insertQuestion(conn, sqlExamId,
                    "Which SQL clause filters grouped rows after aggregation?",
                    "WHERE", "ORDER BY", "HAVING", "GROUP BY", "C", 10,
                    "HAVING filters groups created by GROUP BY, whereas WHERE filters individual rows first.", now));
            sqlQuestions.add(insertQuestion(conn, sqlExamId,
                    "Why is PreparedStatement preferred over Statement in JDBC?",
                    "It eliminates the need for database drivers",
                    "It prevents SQL injection by separating SQL structure from parameters",
                    "It automatically creates database tables",
                    "It bypasses transaction locks", "B", 10,
                    "Parameterized queries bind user input safely instead of concatenating SQL strings.", now));
            sqlQuestions.add(insertQuestion(conn, sqlExamId,
                    "Which normal form eliminates transitive dependencies of non-key attributes?",
                    "First Normal Form (1NF)", "Second Normal Form (2NF)",
                    "Third Normal Form (3NF)", "Unnormalized Form", "C", 10,
                    "3NF requires 2NF and ensures no non-prime attribute depends transitively on a candidate key.", now));
            sqlQuestions.add(insertQuestion(conn, sqlExamId,
                    "Which JOIN returns all rows from the left table and matched rows from the right table?",
                    "INNER JOIN", "LEFT OUTER JOIN", "CROSS JOIN", "SELF JOIN", "B", 10,
                    "LEFT OUTER JOIN preserves unmatched rows from the left table with NULLs for right-side columns.", now));
            sqlQuestions.add(insertQuestion(conn, sqlExamId,
                    "What does ON DELETE CASCADE do on a foreign key constraint?",
                    "Blocks deletion of parent rows",
                    "Sets child foreign keys to NULL",
                    "Automatically deletes referencing child rows when the parent row is deleted",
                    "Duplicates the parent row", "C", 10,
                    "ON DELETE CASCADE propagates deletion from parent records to dependent child records.", now));

            // Exam 3: Data Structures & Algorithms (Multiple attempts allowed)
            int dsaExamId = insertExam(conn,
                    "Data Structures & Algorithms",
                    "Assesses time complexity, stacks, queues, trees, and searching/sorting algorithms.",
                    "Computer Science",
                    15, 50, 30, true, true, adminId, now);

            insertQuestion(conn, dsaExamId,
                    "What is the worst-case time complexity of binary search on a sorted array of size n?",
                    "O(1)", "O(log n)", "O(n)", "O(n log n)", "B", 10,
                    "Binary search halves the search interval on each comparison.", now);
            insertQuestion(conn, dsaExamId,
                    "Which data structure operates in Last-In, First-Out (LIFO) order?",
                    "Queue", "Stack", "Min-Heap", "Graph", "B", 10,
                    "A Stack pushes and pops elements from the top in LIFO order.", now);
            insertQuestion(conn, dsaExamId,
                    "Which tree traversal visits nodes in sorted ascending order for a Binary Search Tree?",
                    "Preorder", "Inorder", "Postorder", "Level-order", "B", 10,
                    "Inorder traversal (Left -> Root -> Right) yields ascending keys in a BST.", now);
            insertQuestion(conn, dsaExamId,
                    "Which sorting algorithm has guaranteed O(n log n) worst-case time complexity?",
                    "Quick Sort", "Bubble Sort", "Merge Sort", "Insertion Sort", "C", 10,
                    "Merge Sort always splits and merges in O(n log n) even on adversarial inputs.", now);
            insertQuestion(conn, dsaExamId,
                    "What is the average lookup time complexity of a well-sized hash table?",
                    "O(1)", "O(log n)", "O(n)", "O(n^2)", "A", 10,
                    "With a good hash function and low load factor, hash table lookups take O(1) expected time.", now);

            // Exam 4: Draft exam for admin demonstration
            int draftExamId = insertExam(conn,
                    "Software Engineering & Testing",
                    "Draft assessment covering SDLC models, unit testing, and clean architecture.",
                    "Software Engineering",
                    10, 20, 12, false, false, adminId, now);

            insertQuestion(conn, draftExamId,
                    "Which testing level verifies individual classes or methods in isolation?",
                    "System Testing", "Unit Testing", "Acceptance Testing", "Regression Testing", "B", 10,
                    "Unit tests validate small isolated units such as services and utility methods.", now);
            insertQuestion(conn, draftExamId,
                    "Which SOLID principle states that classes should be open for extension but closed for modification?",
                    "Single Responsibility", "Open-Closed Principle", "Liskov Substitution", "Dependency Inversion", "B", 10,
                    "The Open-Closed Principle encourages extending behavior via abstraction without altering existing code.", now);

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
