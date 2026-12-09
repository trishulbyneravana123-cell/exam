package com.onlineexam.ui.auth;

import com.onlineexam.model.Role;
import com.onlineexam.model.User;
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
import javax.swing.JComboBox;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JPasswordField;
import javax.swing.JTextField;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridBagLayout;

/**
 * Dedicated Login screen with role-based authentication, rounded controls, and clear error feedback.
 */
public class LoginFrame extends JFrame {
    private static final String ROLE_AUTO = "Auto-Detect Role";
    private static final String ROLE_STUDENT = "Student";
    private static final String ROLE_ADMIN = "Administrator";

    private final AuthService authService = new AuthService();
    private final JTextField identifierField;
    private final JPasswordField passwordField;
    private final JComboBox<String> roleCombo;
    private final AlertBanner alertBanner;

    public LoginFrame() {
        this("");
    }

    public LoginFrame(String prefilledUsername) {
        super("Online Examination System — Sign In");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(960, 650));
        setSize(1000, 680);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());

        add(new AuthBrandingPanel(
                "Online Examination<br/>System",
                "Sign in to administer assessments, curate question banks, or take timed online examinations."
        ), BorderLayout.WEST);

        JPanel rightWrapper = new JPanel(new GridBagLayout());
        rightWrapper.setBackground(AppTheme.BG_CANVAS);
        rightWrapper.setBorder(new EmptyBorder(24, 32, 24, 32));

        RoundedPanel formCard = new RoundedPanel(16, Color.WHITE, AppTheme.BORDER_SUBTLE);
        formCard.setLayout(new BoxLayout(formCard, BoxLayout.Y_AXIS));
        formCard.setBorder(new EmptyBorder(28, 34, 24, 34));
        formCard.setPreferredSize(new Dimension(450, 575));

        JLabel appTitle = new JLabel("ONLINE EXAMINATION SYSTEM");
        appTitle.setFont(AppTheme.FONT_SMALL_BOLD);
        appTitle.setForeground(AppTheme.BLUE_ACCENT);
        appTitle.setAlignmentX(LEFT_ALIGNMENT);

        JLabel header = new JLabel("Sign In to Your Account");
        header.setFont(AppTheme.FONT_H1);
        header.setForeground(AppTheme.NAVY_DARK);
        header.setAlignmentX(LEFT_ALIGNMENT);

        JLabel sub = new JLabel("Enter your credentials below to access your portal.");
        sub.setFont(AppTheme.FONT_BODY);
        sub.setForeground(AppTheme.TEXT_SECONDARY);
        sub.setAlignmentX(LEFT_ALIGNMENT);

        alertBanner = new AlertBanner();
        alertBanner.setAlignmentX(LEFT_ALIGNMENT);

        JLabel roleLbl = UiUtils.createFieldLabel("Sign In As");
        roleLbl.setAlignmentX(LEFT_ALIGNMENT);
        roleCombo = new JComboBox<>(new String[]{ROLE_AUTO, ROLE_STUDENT, ROLE_ADMIN});
        roleCombo.setFont(AppTheme.FONT_BODY);
        roleCombo.setBackground(Color.WHITE);
        roleCombo.putClientProperty("FlatLaf.style", "arc: 10");
        roleCombo.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        roleCombo.setAlignmentX(LEFT_ALIGNMENT);

        JLabel userLbl = UiUtils.createFieldLabel("Username or Email");
        userLbl.setAlignmentX(LEFT_ALIGNMENT);
        identifierField = UiUtils.createTextField(24, "e.g., admin or alice@student.edu");
        identifierField.putClientProperty("JTextField.leadingIcon", AppIcons.of(AppIcons.Kind.USER, 15, AppTheme.TEXT_MUTED));
        identifierField.setText(prefilledUsername);
        identifierField.setMaximumSize(new Dimension(Integer.MAX_VALUE, 40));
        identifierField.setAlignmentX(LEFT_ALIGNMENT);

        JLabel passLbl = UiUtils.createFieldLabel("Password");
        passLbl.setAlignmentX(LEFT_ALIGNMENT);
        passwordField = UiUtils.createPasswordField(24, "Enter your password");
        passwordField.putClientProperty("JTextField.leadingIcon", AppIcons.of(AppIcons.Kind.LOCK, 15, AppTheme.TEXT_MUTED));
        passwordField.setMaximumSize(new Dimension(Integer.MAX_VALUE, 40));
        passwordField.setAlignmentX(LEFT_ALIGNMENT);

        char defaultEcho = passwordField.getEchoChar();
        JCheckBox showPassCheck = new JCheckBox("Show password");
        showPassCheck.setFont(AppTheme.FONT_SMALL);
        showPassCheck.setForeground(AppTheme.TEXT_SECONDARY);
        showPassCheck.setOpaque(false);
        showPassCheck.setAlignmentX(LEFT_ALIGNMENT);
        showPassCheck.addActionListener(e ->
                passwordField.setEchoChar(showPassCheck.isSelected() ? (char) 0 : defaultEcho));

        RoundedButton loginBtn = new RoundedButton(
                "Login", AppIcons.of(AppIcons.Kind.LOCK, 15, Color.WHITE), RoundedButton.Variant.PRIMARY);
        loginBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 42));
        loginBtn.setAlignmentX(LEFT_ALIGNMENT);
        loginBtn.addActionListener(e -> performLogin());

        getRootPane().setDefaultButton(loginBtn);

        RoundedButton registerBtn = new RoundedButton(
                "Register as Student", AppIcons.of(AppIcons.Kind.USER, 15, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        registerBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 40));
        registerBtn.setAlignmentX(LEFT_ALIGNMENT);
        registerBtn.addActionListener(e -> {
            dispose();
            AppNavigator.openRegister();
        });

        // Demo Quick-Fill Panel
        RoundedPanel demoBox = new RoundedPanel(10, AppTheme.LIGHT_BLUE_BG, AppTheme.LIGHT_BLUE_BORDER);
        demoBox.setLayout(new BoxLayout(demoBox, BoxLayout.Y_AXIS));
        demoBox.setBorder(new EmptyBorder(10, 12, 10, 12));
        demoBox.setAlignmentX(LEFT_ALIGNMENT);
        demoBox.setMaximumSize(new Dimension(Integer.MAX_VALUE, 96));

        JLabel demoTitle = new JLabel("Quick Demo Credentials");
        demoTitle.setFont(AppTheme.FONT_SMALL_BOLD);
        demoTitle.setForeground(AppTheme.NAVY_PRIMARY);

        JLabel demoInfo = new JLabel("Admin: admin / admin123   •   Student: alice / student123");
        demoInfo.setFont(AppTheme.FONT_SMALL);
        demoInfo.setForeground(AppTheme.TEXT_SECONDARY);

        JPanel demoActions = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 4));
        demoActions.setOpaque(false);
        RoundedButton fillAdminBtn = new RoundedButton("Fill Admin", RoundedButton.Variant.OUTLINE);
        fillAdminBtn.setFont(AppTheme.FONT_SMALL_BOLD);
        fillAdminBtn.setBorder(new EmptyBorder(4, 10, 4, 10));
        fillAdminBtn.addActionListener(e -> {
            roleCombo.setSelectedItem(ROLE_ADMIN);
            identifierField.setText("admin");
            passwordField.setText("admin123");
            alertBanner.clear();
        });

        RoundedButton fillStudentBtn = new RoundedButton("Fill Student", RoundedButton.Variant.OUTLINE);
        fillStudentBtn.setFont(AppTheme.FONT_SMALL_BOLD);
        fillStudentBtn.setBorder(new EmptyBorder(4, 10, 4, 10));
        fillStudentBtn.addActionListener(e -> {
            roleCombo.setSelectedItem(ROLE_STUDENT);
            identifierField.setText("alice");
            passwordField.setText("student123");
            alertBanner.clear();
        });
        demoActions.add(fillAdminBtn);
        demoActions.add(fillStudentBtn);

        demoBox.add(demoTitle);
        demoBox.add(Box.createVerticalStrut(2));
        demoBox.add(demoInfo);
        demoBox.add(demoActions);

        formCard.add(appTitle);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(header);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(sub);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(alertBanner);
        formCard.add(Box.createVerticalStrut(6));
        formCard.add(roleLbl);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(roleCombo);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(userLbl);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(identifierField);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(passLbl);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(passwordField);
        formCard.add(Box.createVerticalStrut(6));
        formCard.add(showPassCheck);
        formCard.add(Box.createVerticalStrut(14));
        formCard.add(loginBtn);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(registerBtn);
        formCard.add(Box.createVerticalStrut(14));
        formCard.add(demoBox);

        rightWrapper.add(formCard);
        add(rightWrapper, BorderLayout.CENTER);
    }

    private void performLogin() {
        alertBanner.clear();
        String identifier = identifierField.getText();
        String password = new String(passwordField.getPassword());
        Role expectedRole = resolveSelectedRole();

        try {
            User user = authService.login(identifier, password, expectedRole);
            dispose();
            AppNavigator.openDashboard(user);
        } catch (IllegalArgumentException | IllegalStateException ex) {
            alertBanner.showMessage(AlertBanner.Level.ERROR, ex.getMessage(), 320);
        } catch (Exception ex) {
            UiUtils.showError(this, "Database error while signing in: " + ex.getMessage());
        }
    }

    private Role resolveSelectedRole() {
        String selected = (String) roleCombo.getSelectedItem();
        if (ROLE_ADMIN.equals(selected)) {
            return Role.ADMIN;
        }
        if (ROLE_STUDENT.equals(selected)) {
            return Role.STUDENT;
        }
        return null;
    }
}
