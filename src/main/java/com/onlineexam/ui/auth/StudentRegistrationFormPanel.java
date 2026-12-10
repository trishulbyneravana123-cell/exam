package com.onlineexam.ui.auth;

import com.onlineexam.model.StudentUser;
import com.onlineexam.service.AuthService;
import com.onlineexam.ui.components.AlertBanner;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JCheckBox;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JPasswordField;
import javax.swing.JTextField;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.GridLayout;
import java.util.function.Consumer;

/**
 * Reusable student registration form supporting USN, email, optional username, and password creation.
 */
public class StudentRegistrationFormPanel extends JPanel {
    private final AuthService authService;
    private final AlertBanner alertBanner;
    private final JTextField fullNameField;
    private final JTextField usnField;
    private final JTextField emailField;
    private final JTextField usernameField;
    private final JPasswordField passwordField;
    private final JPasswordField confirmPasswordField;
    private final RoundedButton submitBtn;
    private final Consumer<StudentUser> onRegistered;

    public StudentRegistrationFormPanel(AuthService authService,
                                        AlertBanner alertBanner,
                                        String secondaryButtonText,
                                        Runnable onSecondaryAction,
                                        Consumer<StudentUser> onRegistered) {
        this.authService = authService;
        this.alertBanner = alertBanner;
        this.onRegistered = onRegistered;

        setOpaque(false);
        setLayout(new BoxLayout(this, BoxLayout.Y_AXIS));

        fullNameField = UiUtils.createTextField(24, "e.g., Jane Doe");
        usnField = UiUtils.createTextField(24, "e.g., 1MS22CS045");
        emailField = UiUtils.createTextField(24, "e.g., jane@university.edu");
        usernameField = UiUtils.createTextField(24, "Optional — auto-generated if blank");
        passwordField = UiUtils.createPasswordField(14, "Min 6 chars");
        confirmPasswordField = UiUtils.createPasswordField(14, "Re-enter password");

        Dimension fieldMax = new Dimension(Integer.MAX_VALUE, 38);
        fullNameField.setMaximumSize(fieldMax);
        usnField.setMaximumSize(fieldMax);
        emailField.setMaximumSize(fieldMax);
        usernameField.setMaximumSize(fieldMax);
        passwordField.setMaximumSize(fieldMax);
        confirmPasswordField.setMaximumSize(fieldMax);

        fullNameField.setAlignmentX(LEFT_ALIGNMENT);
        usnField.setAlignmentX(LEFT_ALIGNMENT);
        emailField.setAlignmentX(LEFT_ALIGNMENT);
        usernameField.setAlignmentX(LEFT_ALIGNMENT);

        addLabeledField("Full Name", fullNameField);
        addLabeledField("USN (University Seat Number)", usnField);
        addLabeledField("Email Address", emailField);
        addLabeledField("Username (optional)", usernameField);

        JPanel passRow = new JPanel(new GridLayout(1, 2, 10, 0));
        passRow.setOpaque(false);
        passRow.setAlignmentX(LEFT_ALIGNMENT);
        passRow.setMaximumSize(new Dimension(Integer.MAX_VALUE, 62));

        JPanel passCol = new JPanel();
        passCol.setOpaque(false);
        passCol.setLayout(new BoxLayout(passCol, BoxLayout.Y_AXIS));
        JLabel passLbl = UiUtils.createFieldLabel("Password");
        passLbl.setAlignmentX(LEFT_ALIGNMENT);
        passwordField.setAlignmentX(LEFT_ALIGNMENT);
        passCol.add(passLbl);
        passCol.add(Box.createVerticalStrut(4));
        passCol.add(passwordField);

        JPanel confirmCol = new JPanel();
        confirmCol.setOpaque(false);
        confirmCol.setLayout(new BoxLayout(confirmCol, BoxLayout.Y_AXIS));
        JLabel confirmLbl = UiUtils.createFieldLabel("Confirm Password");
        confirmLbl.setAlignmentX(LEFT_ALIGNMENT);
        confirmPasswordField.setAlignmentX(LEFT_ALIGNMENT);
        confirmCol.add(confirmLbl);
        confirmCol.add(Box.createVerticalStrut(4));
        confirmCol.add(confirmPasswordField);

        passRow.add(passCol);
        passRow.add(confirmCol);
        add(passRow);
        add(Box.createVerticalStrut(6));

        char echo = passwordField.getEchoChar();
        JCheckBox showPassCheck = new JCheckBox("Show passwords");
        showPassCheck.setFont(AppTheme.FONT_SMALL);
        showPassCheck.setForeground(AppTheme.TEXT_SECONDARY);
        showPassCheck.setOpaque(false);
        showPassCheck.setAlignmentX(LEFT_ALIGNMENT);
        showPassCheck.addActionListener(e -> {
            char c = showPassCheck.isSelected() ? (char) 0 : echo;
            passwordField.setEchoChar(c);
            confirmPasswordField.setEchoChar(c);
        });

        submitBtn = new RoundedButton(
                "Create Student Account", AppIcons.of(AppIcons.Kind.CHECK_CIRCLE, 15, Color.WHITE), RoundedButton.Variant.PRIMARY);
        submitBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 40));
        submitBtn.setAlignmentX(LEFT_ALIGNMENT);
        submitBtn.addActionListener(e -> handleRegister());

        RoundedButton secondaryBtn = new RoundedButton(secondaryButtonText, RoundedButton.Variant.OUTLINE);
        secondaryBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        secondaryBtn.setAlignmentX(LEFT_ALIGNMENT);
        secondaryBtn.addActionListener(e -> onSecondaryAction.run());

        add(showPassCheck);
        add(Box.createVerticalStrut(10));
        add(submitBtn);
        add(Box.createVerticalStrut(8));
        add(secondaryBtn);
    }

    public RoundedButton getSubmitButton() {
        return submitBtn;
    }

    public void clearForm() {
        fullNameField.setText("");
        usnField.setText("");
        emailField.setText("");
        usernameField.setText("");
        passwordField.setText("");
        confirmPasswordField.setText("");
    }

    private void addLabeledField(String labelText, JTextField field) {
        JLabel lbl = UiUtils.createFieldLabel(labelText);
        lbl.setAlignmentX(LEFT_ALIGNMENT);
        add(lbl);
        add(Box.createVerticalStrut(4));
        add(field);
        add(Box.createVerticalStrut(8));
    }

    private void handleRegister() {
        alertBanner.clear();
        try {
            String rawUsername = usernameField.getText();
            String password = new String(passwordField.getPassword());
            String confirmPassword = new String(confirmPasswordField.getPassword());

            StudentUser created = (rawUsername == null || rawUsername.isBlank())
                    ? authService.registerStudentWithUsn(
                            fullNameField.getText(),
                            usnField.getText(),
                            emailField.getText(),
                            password,
                            confirmPassword)
                    : authService.registerStudentWithUsn(
                            fullNameField.getText(),
                            rawUsername,
                            usnField.getText(),
                            emailField.getText(),
                            password,
                            confirmPassword);

            UiUtils.showInfo(this, "Registration Successful",
                    "Welcome, " + created.getFullName() + "! Your student account has been created.\n"
                            + "USN: " + created.getUsn() + "\n"
                            + "Username: " + created.getUsername() + "\n"
                            + "Email: " + created.getEmail() + "\n\nYou can now sign in.");
            clearForm();
            onRegistered.accept(created);
        } catch (IllegalArgumentException ex) {
            alertBanner.showMessage(AlertBanner.Level.ERROR, ex.getMessage(), 340);
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to register user: " + ex.getMessage());
        }
    }
}
