package com.onlineexam.dao;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.model.ArenaScore;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * JDBC Data Access Object for Mind Arena sessions, scores, streaks, and leaderboards.
 */
public class MindArenaDao {

    public int createSession(int studentId, String gameId, String difficulty, boolean isDaily,
                             String challengeDate, String seed, String startedAt, String expiresAt) throws SQLException {
        String sql = "INSERT INTO arena_sessions (student_id, game_id, difficulty, is_daily_challenge, challenge_date, seed, started_at, expires_at, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setInt(1, studentId);
            ps.setString(2, gameId);
            ps.setString(3, difficulty);
            ps.setInt(4, isDaily ? 1 : 0);
            ps.setString(5, challengeDate);
            ps.setString(6, seed);
            ps.setString(7, startedAt);
            ps.setString(8, expiresAt);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) return rs.getInt(1);
            }
        }
        throw new SQLException("Failed to create arena session.");
    }

    public boolean markSessionSubmitted(int sessionId, int studentId, String submittedAt) throws SQLException {
        String sql = "UPDATE arena_sessions SET submitted_at = ? WHERE id = ? AND student_id = ? AND submitted_at IS NULL";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, submittedAt);
            ps.setInt(2, sessionId);
            ps.setInt(3, studentId);
            return ps.executeUpdate() > 0;
        }
    }

    public int saveScore(ArenaScore s, String challengeDate, String detailsJson) throws SQLException {
        String sql = """
                INSERT INTO arena_scores (
                    session_id, student_id, game_id, difficulty, is_daily_challenge, challenge_date,
                    completed, correct_count, total_items, mistakes, time_taken_seconds,
                    score, xp_earned, details_json, played_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setInt(1, s.getSessionId());
            ps.setInt(2, s.getStudentId());
            ps.setString(3, s.getGameId());
            ps.setString(4, s.getDifficulty());
            ps.setInt(5, s.isDailyChallenge() ? 1 : 0);
            ps.setString(6, challengeDate);
            ps.setInt(7, s.isCompleted() ? 1 : 0);
            ps.setInt(8, s.getCorrectCount());
            ps.setInt(9, s.getTotalItems());
            ps.setInt(10, s.getMistakes());
            ps.setInt(11, s.getTimeTakenSeconds());
            ps.setInt(12, s.getScore());
            ps.setInt(13, s.getXpEarned());
            ps.setString(14, detailsJson == null ? "{}" : detailsJson);
            ps.setString(15, s.getPlayedAt());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    s.setId(rs.getInt(1));
                    return s.getId();
                }
            }
        }
        throw new SQLException("Failed to persist Mind Arena score.");
    }

    public void upsertProfile(int studentId, int xpToAdd, String todayDate, String badgesJson, String updatedAt) throws SQLException {
        try (Connection conn = DatabaseManager.getConnection()) {
            String sel = "SELECT total_xp, current_streak, longest_streak, last_play_date FROM arena_profiles WHERE student_id = ?";
            Integer existingXp = null;
            int curStreak = 0;
            int maxStreak = 0;
            String lastDate = null;
            try (PreparedStatement ps = conn.prepareStatement(sel)) {
                ps.setInt(1, studentId);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        existingXp = rs.getInt("total_xp");
                        curStreak = rs.getInt("current_streak");
                        maxStreak = rs.getInt("longest_streak");
                        lastDate = rs.getString("last_play_date");
                    }
                }
            }

            int nextStreak = computeStreak(lastDate, curStreak, todayDate);
            int nextLongest = Math.max(maxStreak, nextStreak);
            if (existingXp == null) {
                String ins = "INSERT INTO arena_profiles (student_id, total_xp, current_streak, longest_streak, last_play_date, badges_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)";
                try (PreparedStatement ps = conn.prepareStatement(ins)) {
                    ps.setInt(1, studentId);
                    ps.setInt(2, xpToAdd);
                    ps.setInt(3, nextStreak);
                    ps.setInt(4, nextLongest);
                    ps.setString(5, todayDate);
                    ps.setString(6, badgesJson == null ? "[]" : badgesJson);
                    ps.setString(7, updatedAt);
                    ps.executeUpdate();
                }
            } else {
                String upd = "UPDATE arena_profiles SET total_xp = ?, current_streak = ?, longest_streak = ?, last_play_date = ?, badges_json = ?, updated_at = ? WHERE student_id = ?";
                try (PreparedStatement ps = conn.prepareStatement(upd)) {
                    ps.setInt(1, existingXp + xpToAdd);
                    ps.setInt(2, nextStreak);
                    ps.setInt(3, nextLongest);
                    ps.setString(4, todayDate);
                    ps.setString(5, badgesJson == null ? "[]" : badgesJson);
                    ps.setString(6, updatedAt);
                    ps.setInt(7, studentId);
                    ps.executeUpdate();
                }
            }
        }
    }

    private int computeStreak(String lastDate, int curStreak, String todayDate) {
        if (lastDate == null || lastDate.isBlank()) return 1;
        if (lastDate.equals(todayDate)) return Math.max(1, curStreak);
        java.time.LocalDate last = java.time.LocalDate.parse(lastDate);
        java.time.LocalDate today = java.time.LocalDate.parse(todayDate);
        long days = java.time.temporal.ChronoUnit.DAYS.between(last, today);
        return days == 1 ? curStreak + 1 : 1;
    }

    public Map<String, Integer> getStudentSummary(int studentId) throws SQLException {
        Map<String, Integer> stats = new HashMap<>();
        String sql = """
                SELECT COUNT(*) AS plays,
                       COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed,
                       COALESCE(MAX(score), 0) AS best_score
                FROM arena_scores WHERE student_id = ?
                """;
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, studentId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    stats.put("gamesPlayed", rs.getInt("plays"));
                    stats.put("gamesCompleted", rs.getInt("completed"));
                    stats.put("highestScore", rs.getInt("best_score"));
                }
            }
            try (PreparedStatement ps2 = conn.prepareStatement("SELECT total_xp, current_streak FROM arena_profiles WHERE student_id = ?")) {
                ps2.setInt(1, studentId);
                try (ResultSet rs2 = ps2.executeQuery()) {
                    if (rs2.next()) {
                        stats.put("totalXp", rs2.getInt("total_xp"));
                        stats.put("currentStreak", rs2.getInt("current_streak"));
                    } else {
                        stats.put("totalXp", 0);
                        stats.put("currentStreak", 0);
                    }
                }
            }
        }
        return stats;
    }

    public List<ArenaScore> getRecentHistory(int studentId, int limit) throws SQLException {
        String sql = """
                SELECT s.*, u.full_name, u.usn
                FROM arena_scores s
                JOIN users u ON u.id = s.student_id
                WHERE s.student_id = ?
                ORDER BY s.played_at DESC, s.id DESC
                LIMIT ?
                """;
        List<ArenaScore> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, studentId);
            ps.setInt(2, limit);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(mapRow(rs));
            }
        }
        return list;
    }

    public List<Map<String, Object>> getLeaderboard(int limit) throws SQLException {
        String sql = """
                SELECT u.id, u.full_name, u.usn,
                       COALESCE(p.total_xp, 0) AS total_xp,
                       COALESCE(p.current_streak, 0) AS current_streak,
                       COUNT(s.id) AS games_played,
                       COALESCE(MAX(s.score), 0) AS highest_score
                FROM users u
                LEFT JOIN arena_profiles p ON p.student_id = u.id
                LEFT JOIN arena_scores s ON s.student_id = u.id
                WHERE u.role = 'STUDENT' AND u.active = 1
                GROUP BY u.id, u.full_name, u.usn, p.total_xp, p.current_streak
                HAVING COALESCE(p.total_xp, 0) > 0 OR COUNT(s.id) > 0
                ORDER BY total_xp DESC, highest_score DESC, u.full_name ASC
                LIMIT ?
                """;
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, limit);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> row = new HashMap<>();
                    row.put("studentId", rs.getInt("id"));
                    row.put("fullName", rs.getString("full_name"));
                    row.put("usn", rs.getString("usn"));
                    row.put("totalXp", rs.getInt("total_xp"));
                    row.put("currentStreak", rs.getInt("current_streak"));
                    row.put("gamesPlayed", rs.getInt("games_played"));
                    row.put("highestScore", rs.getInt("highest_score"));
                    list.add(row);
                }
            }
        }
        return list;
    }

    public Map<String, Object> getAdminSummary() throws SQLException {
        Map<String, Object> out = new HashMap<>();
        String sql = """
                SELECT COUNT(*) AS total_plays,
                       COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_plays,
                       COUNT(DISTINCT student_id) AS active_players,
                       COALESCE(AVG(score), 0) AS avg_score
                FROM arena_scores
                """;
        try (Connection conn = DatabaseManager.getConnection();
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery(sql)) {
            if (rs.next()) {
                out.put("totalPlays", rs.getInt("total_plays"));
                out.put("completedPlays", rs.getInt("completed_plays"));
                out.put("activePlayers", rs.getInt("active_players"));
                out.put("averageScore", Math.round(rs.getDouble("avg_score")));
            }
        }
        return out;
    }

    private ArenaScore mapRow(ResultSet rs) throws SQLException {
        ArenaScore s = new ArenaScore();
        s.setId(rs.getInt("id"));
        s.setSessionId(rs.getInt("session_id"));
        s.setStudentId(rs.getInt("student_id"));
        s.setStudentName(rs.getString("full_name"));
        s.setStudentUsn(rs.getString("usn"));
        s.setGameId(rs.getString("game_id"));
        s.setDifficulty(rs.getString("difficulty"));
        s.setDailyChallenge(rs.getInt("is_daily_challenge") == 1);
        s.setCompleted(rs.getInt("completed") == 1);
        s.setCorrectCount(rs.getInt("correct_count"));
        s.setTotalItems(rs.getInt("total_items"));
        s.setMistakes(rs.getInt("mistakes"));
        s.setTimeTakenSeconds(rs.getInt("time_taken_seconds"));
        s.setScore(rs.getInt("score"));
        s.setXpEarned(rs.getInt("xp_earned"));
        s.setPlayedAt(rs.getString("played_at"));
        return s;
    }
}
