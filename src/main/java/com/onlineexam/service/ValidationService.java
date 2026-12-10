package com.onlineexam.service;

import java.util.regex.Pattern;

/**
 * Central input validation utilities for authentication, exams, and questions.
 */
public final class ValidationService {
    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-zA-Z0-9._-]{3,30}$");
    private static final Pattern USN_PATTERN = Pattern.compile("^[a-zA-Z0-9][a-zA-Z0-9_-]{2,24}$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private ValidationService() {
    }

    public static String requireNonBlank(String value, String fieldName, int minLength, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        String trimmed = value.trim();
        if (trimmed.length() < minLength) {
            throw new IllegalArgumentException(fieldName + " must be at least " + minLength + " characters.");
        }
        if (trimmed.length() > maxLength) {
            throw new IllegalArgumentException(fieldName + " must not exceed " + maxLength + " characters.");
        }
        return trimmed;
    }

    public static String validateUsername(String username) {
        String trimmed = requireNonBlank(username, "Username", 3, 30);
        if (!USERNAME_PATTERN.matcher(trimmed).matches()) {
            throw new IllegalArgumentException(
                    "Username may contain only letters, numbers, dots, underscores, and hyphens (3-30 chars).");
        }
        return trimmed;
    }

    public static String validateUsn(String usn) {
        String trimmed = requireNonBlank(usn, "USN", 3, 25);
        if (!USN_PATTERN.matcher(trimmed).matches()) {
            throw new IllegalArgumentException(
                    "USN may contain only letters, numbers, hyphens, and underscores (3-25 chars).");
        }
        return trimmed.toUpperCase();
    }

    public static String validateOptionalUsn(String usn) {
        if (usn == null || usn.isBlank()) {
            return null;
        }
        return validateUsn(usn);
    }

    public static String validateEmail(String email) {
        String trimmed = requireNonBlank(email, "Email", 5, 100);
        if (!EMAIL_PATTERN.matcher(trimmed).matches()) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }
        return trimmed.toLowerCase();
    }

    public static void validatePassword(String password, String confirmPassword) {
        if (password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Password is required.");
        }
        if (password.length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters long.");
        }
        if (password.length() > 72) {
            throw new IllegalArgumentException("Password must not exceed 72 characters.");
        }
        if (password.isBlank()) {
            throw new IllegalArgumentException("Password cannot consist only of spaces.");
        }
        if (confirmPassword != null && !password.equals(confirmPassword)) {
            throw new IllegalArgumentException("Password and Confirm Password do not match.");
        }
    }

    public static int parsePositiveInt(String rawValue, String fieldName, int min, int max) {
        if (rawValue == null || rawValue.isBlank()) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        try {
            int parsed = Integer.parseInt(rawValue.trim());
            if (parsed < min || parsed > max) {
                throw new IllegalArgumentException(fieldName + " must be between " + min + " and " + max + ".");
            }
            return parsed;
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException(fieldName + " must be a valid whole number.");
        }
    }

    public static String validateCorrectOption(String option) {
        if (option == null || option.isBlank()) {
            throw new IllegalArgumentException("Correct option must be selected.");
        }
        String normalized = option.trim().toUpperCase();
        if (!normalized.equals("A") && !normalized.equals("B")
                && !normalized.equals("C") && !normalized.equals("D")) {
            throw new IllegalArgumentException("Correct option must be A, B, C, or D.");
        }
        return normalized;
    }
}
