package com.onlineexam.service;

import com.onlineexam.dao.UserDao;
import com.onlineexam.model.AdminUser;
import com.onlineexam.model.Role;
import com.onlineexam.model.StudentUser;
import com.onlineexam.model.User;

import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

/**
 * Handles authentication, registration, and user account management.
 */
public class AuthService {
    private final UserDao userDao;

    public AuthService() {
        this(new UserDao());
    }

    public AuthService(UserDao userDao) {
        this.userDao = userDao;
    }

    public User login(String identifier, String password) throws SQLException {
        return login(identifier, password, null);
    }

    public User login(String identifier, String password, Role expectedRole) throws SQLException {
        String cleanId = ValidationService.requireNonBlank(identifier, "Username or Email", 2, 100);
        if (password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Password is required.");
        }

        Optional<User> userOpt = userDao.findByUsernameOrEmail(cleanId);
        if (userOpt.isEmpty()) {
            throw new IllegalArgumentException("Invalid username/email or password.");
        }

        User user = userOpt.get();
        if (!PasswordHasher.verify(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid username/email or password.");
        }

        if (!user.isActive()) {
            throw new IllegalStateException("Your account is deactivated. Please contact an administrator.");
        }

        if (expectedRole != null && user.getRole() != expectedRole) {
            throw new IllegalArgumentException(
                    "Access denied: Account '" + user.getUsername() + "' is registered as "
                            + user.getRoleDisplayName() + ", not " + expectedRole.getDisplayName() + ".");
        }

        SessionManager.getInstance().startSession(user);
        return user;
    }

    public void logout() {
        SessionManager.getInstance().logout();
    }

    public StudentUser registerStudent(String fullName, String email,
                                       String password, String confirmPassword) throws SQLException {
        String cleanEmail = ValidationService.validateEmail(email);
        String derivedUsername = generateUniqueUsernameFromEmail(cleanEmail);
        return registerStudent(fullName, derivedUsername, cleanEmail, password, confirmPassword);
    }

    public StudentUser registerStudent(String fullName, String username, String email,
                                       String password, String confirmPassword) throws SQLException {
        User created = createUser(fullName, username, email, password, confirmPassword, Role.STUDENT);
        return (StudentUser) created;
    }

    private String generateUniqueUsernameFromEmail(String cleanEmail) throws SQLException {
        String localPart = cleanEmail.substring(0, cleanEmail.indexOf('@'))
                .replaceAll("[^a-zA-Z0-9._-]", "");
        if (localPart.length() < 3) {
            localPart = (localPart + "student").substring(0, 7);
        } else if (localPart.length() > 24) {
            localPart = localPart.substring(0, 24);
        }

        String candidate = localPart;
        int suffix = 1;
        while (userDao.existsByUsername(candidate)) {
            suffix++;
            candidate = localPart + suffix;
        }
        return candidate;
    }

    public User createUser(String fullName, String username, String email,
                           String password, String confirmPassword, Role role) throws SQLException {
        String cleanName = ValidationService.requireNonBlank(fullName, "Full Name", 2, 80);
        String cleanUsername = ValidationService.validateUsername(username);
        String cleanEmail = ValidationService.validateEmail(email);
        ValidationService.validatePassword(password, confirmPassword);

        if (userDao.existsByUsername(cleanUsername)) {
            throw new IllegalArgumentException("Username '" + cleanUsername + "' is already taken.");
        }
        if (userDao.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("Email '" + cleanEmail + "' is already registered.");
        }

        String hash = PasswordHasher.hash(password);
        User user = (role == Role.ADMIN) ? new AdminUser() : new StudentUser();
        user.setFullName(cleanName);
        user.setUsername(cleanUsername);
        user.setEmail(cleanEmail);
        user.setPasswordHash(hash);
        user.setActive(true);

        return userDao.create(user);
    }

    public List<User> getAllUsers() throws SQLException {
        return userDao.findAll();
    }

    public void setUserActive(int userId, boolean active, int actingAdminId) throws SQLException {
        if (userId == actingAdminId && !active) {
            throw new IllegalArgumentException("You cannot deactivate your own active session.");
        }
        userDao.updateActiveStatus(userId, active);
    }

    public User updateOwnProfile(int userId, String fullName, String email) throws SQLException {
        SessionManager session = SessionManager.getInstance();
        if (session.isAuthenticated() && session.requireAuthenticatedUser().getId() != userId) {
            throw new SecurityException("Access denied: Students can only update their own profile.");
        }
        String cleanName = ValidationService.requireNonBlank(fullName, "Full Name", 2, 80);
        String cleanEmail = ValidationService.validateEmail(email);

        if (userDao.existsByEmailForOtherUser(cleanEmail, userId)) {
            throw new IllegalArgumentException("Email '" + cleanEmail + "' is already registered to another account.");
        }

        userDao.updateProfile(userId, cleanName, cleanEmail);
        User updated = userDao.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));
        if (session.isAuthenticated()) {
            session.startSession(updated);
        }
        return updated;
    }

    public void changeOwnPassword(int userId, String currentPassword,
                                  String newPassword, String confirmNewPassword) throws SQLException {
        SessionManager session = SessionManager.getInstance();
        if (session.isAuthenticated() && session.requireAuthenticatedUser().getId() != userId) {
            throw new SecurityException("Access denied: Students can only change their own password.");
        }
        if (currentPassword == null || currentPassword.isEmpty()) {
            throw new IllegalArgumentException("Current password is required.");
        }
        ValidationService.validatePassword(newPassword, confirmNewPassword);

        User user = userDao.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));
        if (!PasswordHasher.verify(currentPassword, user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect.");
        }
        userDao.updatePasswordHash(userId, PasswordHasher.hash(newPassword));
    }

    public void adminResetPassword(int userId, String newPassword, String confirmPassword) throws SQLException {
        ValidationService.validatePassword(newPassword, confirmPassword);
        userDao.updatePasswordHash(userId, PasswordHasher.hash(newPassword));
    }
}
