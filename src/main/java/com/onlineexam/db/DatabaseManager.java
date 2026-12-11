package com.onlineexam.db;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Central JDBC connection factory and lifecycle manager for the SQLite database.
 */
public final class DatabaseManager {
    private static final String DEFAULT_DB_FILE = "data/online_exam.db";
    private static volatile String jdbcUrl = buildJdbcUrl(DEFAULT_DB_FILE);

    private DatabaseManager() {
    }

    public static void configureDatabasePath(String dbFilePath) {
        jdbcUrl = buildJdbcUrl(dbFilePath);
    }

    private static String buildJdbcUrl(String dbFilePath) {
        try {
            Path path = Paths.get(dbFilePath).toAbsolutePath();
            Path parent = path.getParent();
            if (parent != null && !Files.exists(parent)) {
                Files.createDirectories(parent);
            }
            return "jdbc:sqlite:" + path;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to prepare database directory for: " + dbFilePath, ex);
        }
    }

    public static Connection getConnection() throws SQLException {
        Connection conn = DriverManager.getConnection(jdbcUrl);
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("PRAGMA foreign_keys = ON;");
            stmt.execute("PRAGMA busy_timeout = 5000;");
        }
        return conn;
    }

    public static void initializeDatabase() {
        try (Connection conn = getConnection()) {
            SchemaInitializer.createTables(conn);
            SampleDataSeeder.seedIfEmpty(conn);
            SampleDataSeeder.syncAuthorizedAdmins(conn);
            SampleDataSeeder.syncDefaultExamBank(conn);
        } catch (SQLException ex) {
            throw new IllegalStateException("Failed to initialize SQLite database", ex);
        }
    }

    public static String getJdbcUrl() {
        return jdbcUrl;
    }
}
