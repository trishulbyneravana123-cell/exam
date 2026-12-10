package com.onlineexam.model;

import java.time.LocalDateTime;

/**
 * Administrator user with privileges to manage exams, questions, users, and results.
 */
public class AdminUser extends User {

    public AdminUser() {
        super(Role.ADMIN);
    }

    public AdminUser(int id, String fullName, String username, String email,
                     String passwordHash, boolean active, LocalDateTime createdAt) {
        this(id, fullName, username, null, email, passwordHash, active, createdAt);
    }

    public AdminUser(int id, String fullName, String username, String usn, String email,
                     String passwordHash, boolean active, LocalDateTime createdAt) {
        super(id, fullName, username, usn, email, passwordHash, Role.ADMIN, active, createdAt);
    }

    @Override
    public String getDashboardTitle() {
        return "Administrator Control Center";
    }

    @Override
    public boolean canManageExams() {
        return true;
    }
}
