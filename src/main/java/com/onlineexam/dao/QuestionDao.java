package com.onlineexam.dao;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.model.Question;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Data Access Object for exam questions using JDBC PreparedStatements.
 */
public class QuestionDao {

    public List<Question> findByExamId(int examId) throws SQLException {
        String sql = "SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, "
                + "correct_option, marks, explanation, created_at FROM questions "
                + "WHERE exam_id = ? ORDER BY id ASC";
        List<Question> questions = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, examId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    questions.add(mapRow(rs));
                }
            }
        }
        return questions;
    }

    public Optional<Question> findById(int questionId) throws SQLException {
        String sql = "SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, "
                + "correct_option, marks, explanation, created_at FROM questions WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, questionId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return Optional.of(mapRow(rs));
                }
                return Optional.empty();
            }
        }
    }

    public Question create(Question q) throws SQLException {
        String sql = "INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, "
                + "correct_option, marks, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        LocalDateTime createdAt = q.getCreatedAt() != null ? q.getCreatedAt() : LocalDateTime.now();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setInt(1, q.getExamId());
            ps.setString(2, q.getQuestionText());
            ps.setString(3, q.getOptionA());
            ps.setString(4, q.getOptionB());
            ps.setString(5, q.getOptionC());
            ps.setString(6, q.getOptionD());
            ps.setString(7, q.getCorrectOption());
            ps.setInt(8, q.getMarks());
            ps.setString(9, q.getExplanation());
            ps.setString(10, createdAt.toString());
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    q.setId(keys.getInt(1));
                }
            }
        }
        q.setCreatedAt(createdAt);
        return q;
    }

    public void update(Question q) throws SQLException {
        String sql = "UPDATE questions SET question_text = ?, option_a = ?, option_b = ?, option_c = ?, "
                + "option_d = ?, correct_option = ?, marks = ?, explanation = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, q.getQuestionText());
            ps.setString(2, q.getOptionA());
            ps.setString(3, q.getOptionB());
            ps.setString(4, q.getOptionC());
            ps.setString(5, q.getOptionD());
            ps.setString(6, q.getCorrectOption());
            ps.setInt(7, q.getMarks());
            ps.setString(8, q.getExplanation());
            ps.setInt(9, q.getId());
            ps.executeUpdate();
        }
    }

    public void delete(int questionId) throws SQLException {
        String sql = "DELETE FROM questions WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, questionId);
            ps.executeUpdate();
        }
    }

    public void updateMarksForExam(int examId, int marksPerQuestion) throws SQLException {
        String sql = "UPDATE questions SET marks = ? WHERE exam_id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, marksPerQuestion);
            ps.setInt(2, examId);
            ps.executeUpdate();
        }
    }

    public int countAll() throws SQLException {
        String sql = "SELECT COUNT(*) FROM questions";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }

    private Question mapRow(ResultSet rs) throws SQLException {
        return new Question(
                rs.getInt("id"),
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
    }
}
