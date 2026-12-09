package com.onlineexam.model;

/**
 * Defines supported user roles in the Online Examination System.
 */
public enum Role {
    ADMIN("Administrator"),
    STUDENT("Student");

    private final String displayName;

    Role(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static Role fromString(String value) {
        if (value == null) {
            throw new IllegalArgumentException("Role value cannot be null");
        }
        return Role.valueOf(value.trim().toUpperCase());
    }
}
