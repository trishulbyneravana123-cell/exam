package com.onlineexam.model;

import java.time.LocalDateTime;

/**
 * Student user permitted to attempt published examinations and review personal results.
 */
public class StudentUser extends User {

    public StudentUser() {
        super(Role.STUDENT);
    }

    public StudentUser(int id, String fullName, String username, String email,
                       String passwordHash, boolean active, LocalDateTime createdAt) {
        super(id, fullName, username, email, passwordHash, Role.STUDENT, active, createdAt);
    }

    @Override
    public String getDashboardTitle() {
        return "Student Examination Portal";
    }

    @Override
    public boolean canManageExams() {
        return false;
    }
}
