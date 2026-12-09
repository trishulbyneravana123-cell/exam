package com.onlineexam.ui.auth;

import com.onlineexam.model.StudentUser;
import com.onlineexam.service.AuthService;
import com.onlineexam.ui.AppNavigator;
import com.onlineexam.ui.components.AlertBanner;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JCheckBox;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JPasswordField;
import javax.swing.JTextField;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.GridBagLayout;

/**
 * Separate Student Registration screen with rounded inputs, validation alerts, and clean layout.
 */
public class RegisterFrame extends JFrame {
    private final AuthService authService = new AuthService();

    private final JTextField fullNameField;
    private final JTextField usernameField;
    private final JTextField emailField;
    private final JPasswordField passwordField;
    private final JPasswordField confirmPasswordField;
    private final AlertBanner alertBanner;

    public RegisterFrame() {
        super("Online Examination System — Student Registration");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(960, 680));
        setSize(1000, 710);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());

        add(new AuthBrandingPanel(
                "Create Your<br/>Student Account",
                "Register in seconds to access published examinations, track your scores, and review detailed explanations."
        ), BorderLayout.WEST);

        JPanel rightWrapper = new JPanel(new GridBagLayout());
        rightWrapper.setBackground(AppTheme.BG_CANVAS);
        rightWrapper.setBorder(new EmptyBorder(20, 28, 20, 28));

        RoundedPanel formCard = new RoundedPanel(16, Color.WHITE, AppTheme.BORDER_SUBTLE);
        formCard.setLayout(new BoxLayout(formCard, BoxLayout.Y_AXIS));
        formCard.setBorder(new EmptyBorder(26, 32, 24, 32));
        formCard.setPreferredSize(new Dimension(455, 610));

        JLabel tag = new JLabel("STUDENT ENROLLMENT");
        tag.setFont(AppTheme.FONT_SMALL_BOLD);
        tag.setForeground(AppTheme.BLUE_ACCENT);
        tag.setAlignmentX(LEFT_ALIGNMENT);

        JLabel header = new JLabel("Student Registration");
        header.setFont(AppTheme.FONT_H1);
        header.setForeground(AppTheme.NAVY_DARK);
        header.setAlignmentX(LEFT_ALIGNMENT);

        JLabel sub = new JLabel("Passwords are salted and hashed with PBKDF2-SHA256.");
        sub.setFont(AppTheme.FONT_SMALL);
        sub.setForeground(AppTheme.TEXT_SECONDARY);
        sub.setAlignmentX(LEFT_ALIGNMENT);

        alertBanner = new AlertBanner();
        alertBanner.setAlignmentX(LEFT_ALIGNMENT);

        fullNameField = UiUtils.createTextField(24, "e.g., Jane Doe");
        emailField = UiUtils.createTextField(24, "e.g., jane@university.edu");
        usernameField = UiUtils.createTextField(24, "Optional — auto-generated if blank");
        passwordField = UiUtils.createPasswordField(24, "Minimum 6 characters");
        confirmPasswordField = UiUtils.createPasswordField(24, "Re-enter your password");

        Dimension fieldMax = new Dimension(Integer.MAX_VALUE, 38);
        fullNameField.setMaximumSize(fieldMax);
        usernameField.setMaximumSize(fieldMax);
        emailField.setMaximumSize(fieldMax);
        passwordField.setMaximumSize(fieldMax);
        confirmPasswordField.setMaximumSize(fieldMax);

        fullNameField.setAlignmentX(LEFT_ALIGNMENT);
        usernameField.setAlignmentX(LEFT_ALIGNMENT);
        emailField.setAlignmentX(LEFT_ALIGNMENT);
        passwordField.setAlignmentX(LEFT_ALIGNMENT);
        confirmPasswordField.setAlignmentX(LEFT_ALIGNMENT);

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

        RoundedButton submitBtn = new RoundedButton(
                "Create Student Account", AppIcons.of(AppIcons.Kind.CHECK_CIRCLE, 15, Color.WHITE), RoundedButton.Variant.PRIMARY);
        submitBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 42));
        submitBtn.setAlignmentX(LEFT_ALIGNMENT);
        submitBtn.addActionListener(e -> handleRegister());
        getRootPane().setDefaultButton(submitBtn);

        RoundedButton backBtn = new RoundedButton("Already have an account? Sign In", RoundedButton.Variant.OUTLINE);
        backBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        backBtn.setAlignmentX(LEFT_ALIGNMENT);
        backBtn.addActionListener(e -> {
            dispose();
            AppNavigator.openLogin("");
        });

        formCard.add(tag);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(header);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(sub);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(alertBanner);
        formCard.add(Box.createVerticalStrut(6));

        addLabeledField(formCard, "Full Name", fullNameField);
        addLabeledField(formCard, "Email Address", emailField);
        addLabeledField(formCard, "Username (optional)", usernameField);
        addLabeledField(formCard, "Password", passwordField);
        addLabeledField(formCard, "Confirm Password", confirmPasswordField);

        formCard.add(showPassCheck);
        formCard.add(Box.createVerticalStrut(14));
        formCard.add(submitBtn);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(backBtn);

        rightWrapper.add(formCard);
        add(rightWrapper, BorderLayout.CENTER);
    }

    private void addLabeledField(JPanel parent, String labelText, JTextField field) {
        JLabel lbl = UiUtils.createFieldLabel(labelText);
        lbl.setAlignmentX(LEFT_ALIGNMENT);
        parent.add(lbl);
        parent.add(Box.createVerticalStrut(4));
        parent.add(field);
        parent.add(Box.createVerticalStrut(10));
    }

    private void handleRegister() {
        alertBanner.clear();
        try {
            String rawUsername = usernameField.getText();
            String password = new String(passwordField.getPassword());
            String confirmPassword = new String(confirmPasswordField.getPassword());

            StudentUser created = (rawUsername == null || rawUsername.isBlank())
                    ? authService.registerStudent(
                            fullNameField.getText(),
                            emailField.getText(),
                            password,
                            confirmPassword)
                    : authService.registerStudent(
                            fullNameField.getText(),
                            rawUsername,
                            emailField.getText(),
                            password,
                            confirmPassword);

            UiUtils.showInfo(this, "Registration Successful",
                    "Welcome, " + created.getFullName() + "! Your student account has been created.\n"
                            + "Username: " + created.getUsername() + "\n"
                            + "Email: " + created.getEmail() + "\n\nYou can now sign in.");
            dispose();
            AppNavigator.openLogin(created.getEmail());
        } catch (IllegalArgumentException ex) {
            alertBanner.showMessage(AlertBanner.Level.ERROR, ex.getMessage(), 340);
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to register user: " + ex.getMessage());
        }
    }
}
