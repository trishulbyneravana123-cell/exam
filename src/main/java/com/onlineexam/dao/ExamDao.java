package com.onlineexam.dao;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.model.Exam;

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
 * Data Access Object for examinations using JDBC PreparedStatements.
 */
public class ExamDao {

    private static final String BASE_SELECT = """
            SELECT e.id, e.title, e.description, e.subject, e.duration_minutes,
                   e.total_marks, e.passing_marks, e.is_published, e.allow_multiple_attempts,
                   e.starts_at, e.ends_at, e.created_by, e.created_at,
                   (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count,
                   (SELECT COUNT(*) FROM results r WHERE r.exam_id = e.id) AS attempt_count
            FROM exams e
            """;

    public List<Exam> findAll() throws SQLException {
        String sql = BASE_SELECT + " ORDER BY e.created_at DESC, e.id DESC";
        List<Exam> exams = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                exams.add(mapRow(rs));
            }
        }
        return exams;
    }

    public List<Exam> findPublished() throws SQLException {
        String sql = BASE_SELECT + " WHERE e.is_published = 1 ORDER BY e.title ASC";
        List<Exam> exams = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                exams.add(mapRow(rs));
            }
        }
        return exams;
    }

    public Optional<Exam> findById(int examId) throws SQLException {
        String sql = BASE_SELECT + " WHERE e.id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, examId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return Optional.of(mapRow(rs));
                }
                return Optional.empty();
            }
        }
    }

    public Exam create(Exam exam) throws SQLException {
        String sql = "INSERT INTO exams (title, description, subject, duration_minutes, total_marks, "
                + "passing_marks, is_published, allow_multiple_attempts, starts_at, ends_at, created_by, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        LocalDateTime createdAt = exam.getCreatedAt() != null ? exam.getCreatedAt() : LocalDateTime.now();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, exam.getTitle());
            ps.setString(2, exam.getDescription());
            ps.setString(3, exam.getSubject());
            ps.setInt(4, exam.getDurationMinutes());
            ps.setInt(5, exam.getTotalMarks());
            ps.setInt(6, exam.getPassingMarks());
            ps.setInt(7, exam.isPublished() ? 1 : 0);
            ps.setInt(8, exam.isAllowMultipleAttempts() ? 1 : 0);
            if (exam.getStartsAt() != null) ps.setString(9, exam.getStartsAt().toString()); else ps.setNull(9, Types.VARCHAR);
            if (exam.getEndsAt() != null) ps.setString(10, exam.getEndsAt().toString()); else ps.setNull(10, Types.VARCHAR);
            ps.setInt(11, exam.getCreatedBy());
            ps.setString(12, createdAt.toString());
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    exam.setId(keys.getInt(1));
                }
            }
        }
        exam.setCreatedAt(createdAt);
        return exam;
    }

    public void update(Exam exam) throws SQLException {
        String sql = "UPDATE exams SET title = ?, description = ?, subject = ?, duration_minutes = ?, "
                + "total_marks = ?, passing_marks = ?, is_published = ?, allow_multiple_attempts = ?, "
                + "starts_at = ?, ends_at = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, exam.getTitle());
            ps.setString(2, exam.getDescription());
            ps.setString(3, exam.getSubject());
            ps.setInt(4, exam.getDurationMinutes());
            ps.setInt(5, exam.getTotalMarks());
            ps.setInt(6, exam.getPassingMarks());
            ps.setInt(7, exam.isPublished() ? 1 : 0);
            ps.setInt(8, exam.isAllowMultipleAttempts() ? 1 : 0);
            if (exam.getStartsAt() != null) ps.setString(9, exam.getStartsAt().toString()); else ps.setNull(9, Types.VARCHAR);
            if (exam.getEndsAt() != null) ps.setString(10, exam.getEndsAt().toString()); else ps.setNull(10, Types.VARCHAR);
            ps.setInt(11, exam.getId());
            ps.executeUpdate();
        }
    }

    public void updatePublishStatus(int examId, boolean published) throws SQLException {
        String sql = "UPDATE exams SET is_published = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, published ? 1 : 0);
            ps.setInt(2, examId);
            ps.executeUpdate();
        }
    }

    public void recalculateTotalMarks(int examId) throws SQLException {
        String sql = """
                UPDATE exams
                SET total_marks = COALESCE((SELECT SUM(marks) FROM questions WHERE exam_id = ?), 0)
                WHERE id = ?
                """;
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, examId);
            ps.setInt(2, examId);
            ps.executeUpdate();
        }
    }

    public void delete(int examId) throws SQLException {
        String sql = "DELETE FROM exams WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, examId);
            ps.executeUpdate();
        }
    }

    private Exam mapRow(ResultSet rs) throws SQLException {
        Exam exam = new Exam(
                rs.getInt("id"),
                rs.getString("title"),
                rs.getString("description"),
                rs.getString("subject"),
                rs.getInt("duration_minutes"),
                rs.getInt("total_marks"),
                rs.getInt("passing_marks"),
                rs.getInt("is_published") == 1,
                rs.getInt("created_by"),
                LocalDateTime.parse(rs.getString("created_at"))
        );
        exam.setAllowMultipleAttempts(rs.getInt("allow_multiple_attempts") == 1);
        String startsAtRaw = rs.getString("starts_at");
        if (startsAtRaw != null && !startsAtRaw.isBlank()) {
            exam.setStartsAt(LocalDateTime.parse(startsAtRaw));
        }
        String endsAtRaw = rs.getString("ends_at");
        if (endsAtRaw != null && !endsAtRaw.isBlank()) {
            exam.setEndsAt(LocalDateTime.parse(endsAtRaw));
        }
        exam.setQuestionCount(rs.getInt("question_count"));
        exam.setAttemptCount(rs.getInt("attempt_count"));
        return exam;
    }
}
