package com.onlineexam.dao;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.model.DashboardStats;
import com.onlineexam.model.ExamResult;
import com.onlineexam.model.Question;
import com.onlineexam.model.StudentAnswer;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Data Access Object for exam results and per-question student answers.
 */
public class ResultDao {

    private static final String BASE_RESULT_SELECT = """
            SELECT r.id, r.exam_id, r.student_id, r.score, r.total_marks, r.percentage,
                   r.correct_count, r.wrong_count, r.unanswered_count, r.passed,
                   r.time_taken_seconds, r.submitted_at,
                   e.title AS exam_title, e.subject AS exam_subject,
                   COALESCE(r.passing_marks, e.passing_marks) AS passing_marks,
                   u.full_name AS student_name, u.username AS student_username, u.usn AS student_usn
            FROM results r
            JOIN exams e ON e.id = r.exam_id
            JOIN users u ON u.id = r.student_id
            """;

    public ExamResult saveResultWithAnswers(ExamResult result, List<StudentAnswer> answers) throws SQLException {
        String insertResultSql = "INSERT INTO results (exam_id, student_id, score, total_marks, passing_marks, percentage, "
                + "correct_count, wrong_count, unanswered_count, passed, time_taken_seconds, submitted_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        String insertAnswerSql = "INSERT INTO student_answers (result_id, question_id, selected_option, is_correct) "
                + "VALUES (?, ?, ?, ?)";

        LocalDateTime submittedAt = result.getSubmittedAt() != null ? result.getSubmittedAt() : LocalDateTime.now();

        try (Connection conn = DatabaseManager.getConnection()) {
            boolean prevAutoCommit = conn.getAutoCommit();
            conn.setAutoCommit(false);
            try {
                try (PreparedStatement ps = conn.prepareStatement(insertResultSql, Statement.RETURN_GENERATED_KEYS)) {
                    ps.setInt(1, result.getExamId());
                    ps.setInt(2, result.getStudentId());
                    ps.setInt(3, result.getScore());
                    ps.setInt(4, result.getTotalMarks());
                    ps.setInt(5, result.getPassingMarks());
                    ps.setDouble(6, result.getPercentage());
                    ps.setInt(7, result.getCorrectCount());
                    ps.setInt(8, result.getWrongCount());
                    ps.setInt(9, result.getUnansweredCount());
                    ps.setInt(10, result.isPassed() ? 1 : 0);
                    ps.setInt(11, result.getTimeTakenSeconds());
                    ps.setString(12, submittedAt.toString());
                    ps.executeUpdate();

                    try (ResultSet keys = ps.getGeneratedKeys()) {
                        if (keys.next()) {
                            result.setId(keys.getInt(1));
                        }
                    }
                }

                try (PreparedStatement ansPs = conn.prepareStatement(insertAnswerSql)) {
                    for (StudentAnswer ans : answers) {
                        ansPs.setInt(1, result.getId());
                        ansPs.setInt(2, ans.getQuestionId());
                        if (ans.getSelectedOption() == null || ans.getSelectedOption().isBlank()) {
                            ansPs.setNull(3, Types.VARCHAR);
                        } else {
                            ansPs.setString(3, ans.getSelectedOption());
                        }
                        ansPs.setInt(4, ans.isCorrect() ? 1 : 0);
                        ansPs.addBatch();
                    }
                    ansPs.executeBatch();
                }

                conn.commit();
                result.setSubmittedAt(submittedAt);
                return result;
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(prevAutoCommit);
            }
        }
    }

    public List<ExamResult> findAllDetailed() throws SQLException {
        String sql = BASE_RESULT_SELECT + " ORDER BY r.submitted_at DESC, r.id DESC";
        List<ExamResult> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(mapResultRow(rs));
            }
        }
        return list;
    }

    public boolean hasStudentAttemptedExam(int studentId, int examId) throws SQLException {
        String sql = "SELECT 1 FROM results WHERE student_id = ? AND exam_id = ? LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, studentId);
            ps.setInt(2, examId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public Optional<ExamResult> findByIdAndStudentId(int resultId, int studentId) throws SQLException {
        String sql = BASE_RESULT_SELECT + " WHERE r.id = ? AND r.student_id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, resultId);
            ps.setInt(2, studentId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return Optional.of(mapResultRow(rs));
                }
                return Optional.empty();
            }
        }
    }

    public List<ExamResult> findByStudentId(int studentId) throws SQLException {
        String sql = BASE_RESULT_SELECT + " WHERE r.student_id = ? ORDER BY r.submitted_at DESC, r.id DESC";
        List<ExamResult> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, studentId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(mapResultRow(rs));
                }
            }
        }
        return list;
    }

    public Optional<ExamResult> findById(int resultId) throws SQLException {
        String sql = BASE_RESULT_SELECT + " WHERE r.id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, resultId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return Optional.of(mapResultRow(rs));
                }
                return Optional.empty();
            }
        }
    }

    public List<StudentAnswer> findAnswersByResultId(int resultId) throws SQLException {
        String sql = """
                SELECT sa.id AS sa_id, sa.result_id, sa.question_id, sa.selected_option, sa.is_correct,
                       q.exam_id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
                       q.correct_option, q.marks, q.explanation, q.created_at
                FROM student_answers sa
                JOIN questions q ON q.id = sa.question_id
                WHERE sa.result_id = ?
                ORDER BY q.id ASC
                """;
        List<StudentAnswer> answers = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, resultId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    StudentAnswer sa = new StudentAnswer(
                            rs.getInt("result_id"),
                            rs.getInt("question_id"),
                            rs.getString("selected_option"),
                            rs.getInt("is_correct") == 1
                    );
                    sa.setId(rs.getInt("sa_id"));

                    Question q = new Question(
                            rs.getInt("question_id"),
                            rs.getInt("exam_id"),
                            rs.getString("question_text"),
                            rs.getString("option_a"),
                            rs.getString("option_b"),
                            rs.getString("option_c"),
                            rs.getString("option_d"),
                            rs.getString("correct_option"),
                            rs.getInt("marks"),
                            rs.getString("explanation"),
                            LocalDateTime.parse(rs.getString("created_at"))
                    );
                    sa.setQuestion(q);
                    answers.add(sa);
                }
            }
        }
        return answers;
    }

    public DashboardStats getAdminDashboardStats() throws SQLException {
        String sql = """
                SELECT
                    (SELECT COUNT(*) FROM exams) AS total_exams,
                    (SELECT COUNT(*) FROM exams WHERE is_published = 1) AS published_exams,
                    (SELECT COUNT(*) FROM questions) AS total_questions,
                    (SELECT COUNT(*) FROM users WHERE role = 'STUDENT') AS total_students,
                    (SELECT COUNT(*) FROM results) AS total_submissions,
                    (SELECT COALESCE(AVG(percentage), 0) FROM results) AS avg_percentage,
                    (SELECT COALESCE(AVG(CASE WHEN passed = 1 THEN 100.0 ELSE 0.0 END), 0) FROM results) AS pass_rate
                """;
        DashboardStats stats = new DashboardStats();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            if (rs.next()) {
                stats.setTotalExams(rs.getInt("total_exams"));
                stats.setPublishedExams(rs.getInt("published_exams"));
                stats.setTotalQuestions(rs.getInt("total_questions"));
                stats.setTotalStudents(rs.getInt("total_students"));
                stats.setTotalSubmissions(rs.getInt("total_submissions"));
                stats.setAveragePercentage(rs.getDouble("avg_percentage"));
                stats.setPassRatePercentage(rs.getDouble("pass_rate"));
            }
        }
        return stats;
    }

    public DashboardStats getStudentStats(int studentId) throws SQLException {
        String sql = """
                SELECT
                    (SELECT COUNT(*) FROM exams WHERE is_published = 1) AS published_exams,
                    (SELECT COUNT(*) FROM results WHERE student_id = ?) AS total_submissions,
                    (SELECT COALESCE(AVG(percentage), 0) FROM results WHERE student_id = ?) AS avg_percentage,
                    (SELECT COALESCE(AVG(CASE WHEN passed = 1 THEN 100.0 ELSE 0.0 END), 0) FROM results WHERE student_id = ?) AS pass_rate
                """;
        DashboardStats stats = new DashboardStats();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, studentId);
            ps.setInt(2, studentId);
            ps.setInt(3, studentId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    stats.setPublishedExams(rs.getInt("published_exams"));
                    stats.setTotalSubmissions(rs.getInt("total_submissions"));
                    stats.setAveragePercentage(rs.getDouble("avg_percentage"));
                    stats.setPassRatePercentage(rs.getDouble("pass_rate"));
                }
            }
        }
        return stats;
    }

    private ExamResult mapResultRow(ResultSet rs) throws SQLException {
        ExamResult result = new ExamResult();
        result.setId(rs.getInt("id"));
        result.setExamId(rs.getInt("exam_id"));
        result.setStudentId(rs.getInt("student_id"));
        result.setScore(rs.getInt("score"));
        result.setTotalMarks(rs.getInt("total_marks"));
        result.setPercentage(rs.getDouble("percentage"));
        result.setCorrectCount(rs.getInt("correct_count"));
        result.setWrongCount(rs.getInt("wrong_count"));
        result.setUnansweredCount(rs.getInt("unanswered_count"));
        result.setPassed(rs.getInt("passed") == 1);
        result.setTimeTakenSeconds(rs.getInt("time_taken_seconds"));
        result.setSubmittedAt(LocalDateTime.parse(rs.getString("submitted_at")));
        result.setExamTitle(rs.getString("exam_title"));
        result.setSubject(rs.getString("exam_subject"));
        result.setPassingMarks(rs.getInt("passing_marks"));
        result.setStudentName(rs.getString("student_name"));
        result.setStudentUsername(rs.getString("student_username"));
        result.setStudentUsn(rs.getString("student_usn"));
        return result;
    }
}
