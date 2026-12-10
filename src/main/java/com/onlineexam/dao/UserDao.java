package com.onlineexam.dao;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.model.AdminUser;
import com.onlineexam.model.Role;
import com.onlineexam.model.StudentUser;
import com.onlineexam.model.User;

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
 * Data Access Object for user accounts using parameterized JDBC PreparedStatements.
 */
public class UserDao {

    public Optional<User> findByUsernameOrEmail(String identifier) throws SQLException {
        return findByLoginIdentifier(identifier);
    }

    public Optional<User> findByLoginIdentifier(String identifier) throws SQLException {
        String sql = "SELECT id, full_name, username, usn, email, password_hash, role, active, created_at "
                + "FROM users WHERE username = ? OR email = ? OR usn = ? COLLATE NOCASE LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, identifier);
            ps.setString(2, identifier);
            ps.setString(3, identifier);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return Optional.of(mapRow(rs));
                }
                return Optional.empty();
            }
        }
    }

    public Optional<User> findById(int id) throws SQLException {
        String sql = "SELECT id, full_name, username, usn, email, password_hash, role, active, created_at "
                + "FROM users WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return Optional.of(mapRow(rs));
                }
                return Optional.empty();
            }
        }
    }

    public boolean existsByUsername(String username) throws SQLException {
        String sql = "SELECT 1 FROM users WHERE username = ? LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, username);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public boolean existsByEmail(String email) throws SQLException {
        String sql = "SELECT 1 FROM users WHERE email = ? LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, email);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public boolean existsByUsn(String usn) throws SQLException {
        if (usn == null || usn.isBlank()) {
            return false;
        }
        String sql = "SELECT 1 FROM users WHERE usn = ? COLLATE NOCASE LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, usn.trim());
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public boolean existsByUsnForOtherUser(String usn, int excludeUserId) throws SQLException {
        if (usn == null || usn.isBlank()) {
            return false;
        }
        String sql = "SELECT 1 FROM users WHERE usn = ? COLLATE NOCASE AND id <> ? LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, usn.trim());
            ps.setInt(2, excludeUserId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public boolean existsByEmailForOtherUser(String email, int excludeUserId) throws SQLException {
        String sql = "SELECT 1 FROM users WHERE email = ? AND id <> ? LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, email);
            ps.setInt(2, excludeUserId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public void updateProfile(int userId, String fullName, String email) throws SQLException {
        String sql = "UPDATE users SET full_name = ?, email = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, fullName);
            ps.setString(2, email);
            ps.setInt(3, userId);
            ps.executeUpdate();
        }
    }

    public void updateProfile(int userId, String fullName, String email, String usn) throws SQLException {
        String sql = "UPDATE users SET full_name = ?, email = ?, usn = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, fullName);
            ps.setString(2, email);
            if (usn == null || usn.isBlank()) {
                ps.setNull(3, Types.VARCHAR);
            } else {
                ps.setString(3, usn.trim().toUpperCase());
            }
            ps.setInt(4, userId);
            ps.executeUpdate();
        }
    }

    public List<User> findAll() throws SQLException {
        String sql = "SELECT id, full_name, username, usn, email, password_hash, role, active, created_at "
                + "FROM users ORDER BY role ASC, created_at DESC";
        List<User> users = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                users.add(mapRow(rs));
            }
        }
        return users;
    }

    public User create(User user) throws SQLException {
        String sql = "INSERT INTO users (full_name, username, usn, email, password_hash, role, active, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        LocalDateTime createdAt = user.getCreatedAt() != null ? user.getCreatedAt() : LocalDateTime.now();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, user.getFullName());
            ps.setString(2, user.getUsername());
            if (user.getUsn() == null || user.getUsn().isBlank()) {
                ps.setNull(3, Types.VARCHAR);
            } else {
                String normalizedUsn = user.getUsn().trim().toUpperCase();
                user.setUsn(normalizedUsn);
                ps.setString(3, normalizedUsn);
            }
            ps.setString(4, user.getEmail());
            ps.setString(5, user.getPasswordHash());
            ps.setString(6, user.getRole().name());
            ps.setInt(7, user.isActive() ? 1 : 0);
            ps.setString(8, createdAt.toString());
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    user.setId(keys.getInt(1));
                }
            }
        }
        user.setCreatedAt(createdAt);
        return user;
    }

    public void updateActiveStatus(int userId, boolean active) throws SQLException {
        String sql = "UPDATE users SET active = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, active ? 1 : 0);
            ps.setInt(2, userId);
            ps.executeUpdate();
        }
    }

    public void updatePasswordHash(int userId, String newPasswordHash) throws SQLException {
        String sql = "UPDATE users SET password_hash = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, newPasswordHash);
            ps.setInt(2, userId);
            ps.executeUpdate();
        }
    }

    public int countByRole(Role role) throws SQLException {
        String sql = "SELECT COUNT(*) FROM users WHERE role = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, role.name());
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getInt(1) : 0;
            }
        }
    }

    private User mapRow(ResultSet rs) throws SQLException {
        int id = rs.getInt("id");
        String fullName = rs.getString("full_name");
        String username = rs.getString("username");
        String usn = rs.getString("usn");
        String email = rs.getString("email");
        String passwordHash = rs.getString("password_hash");
        Role role = Role.fromString(rs.getString("role"));
        boolean active = rs.getInt("active") == 1;
        LocalDateTime createdAt = LocalDateTime.parse(rs.getString("created_at"));

        return switch (role) {
            case ADMIN -> new AdminUser(id, fullName, username, usn, email, passwordHash, active, createdAt);
            case STUDENT -> new StudentUser(id, fullName, username, usn, email, passwordHash, active, createdAt);
        };
    }
}
