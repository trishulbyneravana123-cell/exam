package com.onlineexam.service;

import com.onlineexam.dao.UserDao;
import com.onlineexam.model.AdminUser;
import com.onlineexam.model.Role;
import com.onlineexam.model.StudentUser;
import com.onlineexam.model.User;

import java.sql.SQLException;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Handles authentication, registration, and user account management.
 */
public class AuthService {
    public static final List<String> AUTHORIZED_ADMIN_EMAILS = List.of(
            "meghan.dc19@gmail.com",
            "trishulbyneravana123@gmail.com",
            "adithyapy23@gmail.com"
    );

    public static boolean isAuthorizedAdminEmail(String email) {
        return email != null && AUTHORIZED_ADMIN_EMAILS.contains(email.trim().toLowerCase(Locale.ROOT));
    }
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
        String cleanId = ValidationService.requireNonBlank(identifier, "Username, Email, or USN", 2, 100);
        if (password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Password is required.");
        }

        Optional<User> userOpt = userDao.findByLoginIdentifier(cleanId);
        if (userOpt.isEmpty()) {
            throw new IllegalArgumentException("Invalid username/email/USN or password.");
        }

        User user = userOpt.get();
        if (!PasswordHasher.verify(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid username/email/USN or password.");
        }

        if (!user.isActive()) {
            throw new IllegalStateException("Your account is deactivated. Please contact an administrator.");
        }

        if (user.getRole() == Role.ADMIN && !isAuthorizedAdminEmail(user.getEmail())) {
            throw new IllegalArgumentException(
                    "Access denied: Only authorized administration emails can access the Administrator Console.");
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
        User created = createUser(fullName, username, null, email, password, confirmPassword, Role.STUDENT);
        return (StudentUser) created;
    }

    public StudentUser registerStudentWithUsn(String fullName, String usn, String email,
                                              String password, String confirmPassword) throws SQLException {
        return registerStudentWithUsn(fullName, null, usn, email, password, confirmPassword);
    }

    public StudentUser registerStudentWithUsn(String fullName, String username, String usn, String email,
                                              String password, String confirmPassword) throws SQLException {
        String cleanUsn = ValidationService.validateUsn(usn);
        String cleanEmail = ValidationService.validateEmail(email);
        String resolvedUsername = (username == null || username.isBlank())
                ? generateUniqueUsernameFromEmail(cleanEmail)
                : username;
        User created = createUser(fullName, resolvedUsername, cleanUsn, cleanEmail, password, confirmPassword, Role.STUDENT);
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
        return createUser(fullName, username, null, email, password, confirmPassword, role);
    }

    public User createUser(String fullName, String username, String usn, String email,
                           String password, String confirmPassword, Role role) throws SQLException {
        String cleanName = ValidationService.requireNonBlank(fullName, "Full Name", 2, 80);
        String cleanUsername = ValidationService.validateUsername(username);
        String cleanUsn = ValidationService.validateOptionalUsn(usn);
        String cleanEmail = ValidationService.validateEmail(email);
        ValidationService.validatePassword(password, confirmPassword);

        if (role == Role.ADMIN && !isAuthorizedAdminEmail(cleanEmail)) {
            throw new IllegalArgumentException(
                    "Only authorized administration emails may be assigned the Administrator role.");
        }
        if (role == Role.STUDENT && isAuthorizedAdminEmail(cleanEmail)) {
            throw new IllegalArgumentException(
                    "Email '" + cleanEmail + "' is reserved for Administration. Please sign in as Administrator.");
        }

        if (userDao.existsByUsername(cleanUsername)) {
            throw new IllegalArgumentException("Username '" + cleanUsername + "' is already taken.");
        }
        if (cleanUsn != null && userDao.existsByUsn(cleanUsn)) {
            throw new IllegalArgumentException("USN '" + cleanUsn + "' is already registered.");
        }
        if (userDao.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("Email '" + cleanEmail + "' is already registered.");
        }

        String hash = PasswordHasher.hash(password);
        User user = (role == Role.ADMIN) ? new AdminUser() : new StudentUser();
        user.setFullName(cleanName);
        user.setUsername(cleanUsername);
        user.setUsn(cleanUsn);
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
        User existing = userDao.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));
        return updateOwnProfile(userId, fullName, email, existing.getUsn());
    }

    public User updateOwnProfile(int userId, String fullName, String email, String usn) throws SQLException {
        SessionManager session = SessionManager.getInstance();
        if (session.isAuthenticated() && session.requireAuthenticatedUser().getId() != userId) {
            throw new SecurityException("Access denied: Students can only update their own profile.");
        }
        String cleanName = ValidationService.requireNonBlank(fullName, "Full Name", 2, 80);
        String cleanEmail = ValidationService.validateEmail(email);
        String cleanUsn = ValidationService.validateOptionalUsn(usn);

        User currentRecord = userDao.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));
        if (currentRecord.getRole() == Role.ADMIN && !isAuthorizedAdminEmail(cleanEmail)) {
            throw new IllegalArgumentException("Administration accounts must keep an authorized administration email.");
        }
        if (currentRecord.getRole() == Role.STUDENT && isAuthorizedAdminEmail(cleanEmail)) {
            throw new IllegalArgumentException("Email '" + cleanEmail + "' is reserved for Administration.");
        }

        if (userDao.existsByEmailForOtherUser(cleanEmail, userId)) {
            throw new IllegalArgumentException("Email '" + cleanEmail + "' is already registered to another account.");
        }
        if (cleanUsn != null && userDao.existsByUsnForOtherUser(cleanUsn, userId)) {
            throw new IllegalArgumentException("USN '" + cleanUsn + "' is already registered to another account.");
        }

        userDao.updateProfile(userId, cleanName, cleanEmail, cleanUsn);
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
