package com.onlineexam.model;

import java.time.LocalDateTime;

/**
 * Abstract user entity encapsulating shared profile and authentication attributes.
 * Subclasses specialize role-specific permissions and presentation behavior.
 */
public abstract class User extends BaseEntity {
    private String fullName;
    private String username;
    private String usn;
    private String email;
    private String passwordHash;
    private Role role;
    private boolean active;

    protected User(Role role) {
        super();
        this.role = role;
        this.active = true;
    }

    protected User(int id, String fullName, String username, String email,
                   String passwordHash, Role role, boolean active, LocalDateTime createdAt) {
        this(id, fullName, username, null, email, passwordHash, role, active, createdAt);
    }

    protected User(int id, String fullName, String username, String usn, String email,
                   String passwordHash, Role role, boolean active, LocalDateTime createdAt) {
        super(id, createdAt);
        this.fullName = fullName;
        this.username = username;
        this.usn = usn;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.active = active;
    }

    public abstract String getDashboardTitle();

    public abstract boolean canManageExams();

    public String getRoleDisplayName() {
        return role.getDisplayName();
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getUsn() {
        return usn;
    }

    public void setUsn(String usn) {
        this.usn = usn;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public String getInitials() {
        if (fullName == null || fullName.isBlank()) {
            return username != null && !username.isBlank()
                    ? username.substring(0, 1).toUpperCase()
                    : "U";
        }
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        }
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1)).toUpperCase();
    }
}
