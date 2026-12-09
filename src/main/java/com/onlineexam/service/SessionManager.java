package com.onlineexam.service;

import com.onlineexam.model.Role;
import com.onlineexam.model.User;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Optional;
import java.util.UUID;

/**
 * Thread-safe desktop session manager tracking the currently authenticated user,
 * role authorization checks, and session lifecycle.
 */
public final class SessionManager {
    private static final SessionManager INSTANCE = new SessionManager();
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm:ss");

    private User currentUser;
    private String sessionId;
    private LocalDateTime loginTime;

    private SessionManager() {
    }

    public static SessionManager getInstance() {
        return INSTANCE;
    }

    public synchronized void startSession(User user) {
        if (user == null) {
            throw new IllegalArgumentException("Authenticated user cannot be null.");
        }
        this.currentUser = user;
        this.sessionId = UUID.randomUUID().toString();
        this.loginTime = LocalDateTime.now();
    }

    public synchronized void logout() {
        this.currentUser = null;
        this.sessionId = null;
        this.loginTime = null;
    }

    public synchronized boolean isAuthenticated() {
        return currentUser != null;
    }

    public synchronized Optional<User> getCurrentUser() {
        return Optional.ofNullable(currentUser);
    }

    public synchronized User requireAuthenticatedUser() {
        if (currentUser == null) {
            throw new IllegalStateException("No active user session. Please sign in.");
        }
        return currentUser;
    }

    public synchronized boolean hasRole(Role role) {
        return currentUser != null && currentUser.getRole() == role;
    }

    public synchronized User requireRole(Role expectedRole) {
        User user = requireAuthenticatedUser();
        if (user.getRole() != expectedRole) {
            throw new SecurityException(
                    "Access denied: Role " + expectedRole.name() + " required, but current user is "
                            + user.getRole().name() + ".");
        }
        return user;
    }

    public synchronized String getSessionId() {
        return sessionId;
    }

    public synchronized LocalDateTime getLoginTime() {
        return loginTime;
    }

    public synchronized String getSessionSummary() {
        if (currentUser == null || loginTime == null) {
            return "No Active Session";
        }
        return currentUser.getRole().name() + "  •  Signed in at " + loginTime.format(TIME_FMT);
    }
}
