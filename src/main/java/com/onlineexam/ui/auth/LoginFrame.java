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
import java.awt.CardLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridBagLayout;
import java.awt.GridLayout;

/**
 * Dedicated Login screen with role-based authentication, inline USN student registration,
 * rounded controls, and clear error feedback.
 */
public class LoginFrame extends JFrame {
    private static final String ROLE_AUTO = "Auto-Detect Role";
    private static final String ROLE_STUDENT = "Student";
    private static final String ROLE_ADMIN = "Administrator";

    private static final String CARD_SIGN_IN = "SIGN_IN";
    private static final String CARD_REGISTER = "REGISTER";

    private final AuthService authService = new AuthService();
    private final JTextField identifierField;
    private final JPasswordField passwordField;
    private final JComboBox<String> roleCombo;
    private final AlertBanner alertBanner;
    private final JLabel headerLabel;
    private final JLabel subLabel;
    private final CardLayout cardLayout;
    private final JPanel cardPanel;
    private final RoundedButton signInTabBtn;
    private final RoundedButton registerTabBtn;
    private final RoundedButton loginBtn;
    private final StudentRegistrationFormPanel registrationPanel;

    public LoginFrame() {
        this("");
    }

    public LoginFrame(String prefilledUsername) {
        super("Online Examination System — Sign In");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(960, 690));
        setSize(1020, 720);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());

        add(new AuthBrandingPanel(
                "Online Examination<br/>System",
                "Sign in with your Username, Email, or USN — or register a new student account with your USN."
        ), BorderLayout.WEST);

        JPanel rightWrapper = new JPanel(new GridBagLayout());
        rightWrapper.setBackground(AppTheme.BG_CANVAS);
        rightWrapper.setBorder(new EmptyBorder(20, 32, 20, 32));

        RoundedPanel formCard = new RoundedPanel(16, Color.WHITE, AppTheme.BORDER_SUBTLE);
        formCard.setLayout(new BoxLayout(formCard, BoxLayout.Y_AXIS));
        formCard.setBorder(new EmptyBorder(24, 34, 22, 34));
        formCard.setPreferredSize(new Dimension(470, 620));

        JLabel appTitle = new JLabel("ONLINE EXAMINATION SYSTEM");
        appTitle.setFont(AppTheme.FONT_SMALL_BOLD);
        appTitle.setForeground(AppTheme.BLUE_ACCENT);
        appTitle.setAlignmentX(LEFT_ALIGNMENT);

        headerLabel = new JLabel("Sign In to Your Account");
        headerLabel.setFont(AppTheme.FONT_H1);
        headerLabel.setForeground(AppTheme.NAVY_DARK);
        headerLabel.setAlignmentX(LEFT_ALIGNMENT);

        subLabel = new JLabel("Enter your Username, Email, or USN below to access your portal.");
        subLabel.setFont(AppTheme.FONT_SMALL);
        subLabel.setForeground(AppTheme.TEXT_SECONDARY);
        subLabel.setAlignmentX(LEFT_ALIGNMENT);

        JPanel tabBar = new JPanel(new GridLayout(1, 2, 8, 0));
        tabBar.setOpaque(false);
        tabBar.setAlignmentX(LEFT_ALIGNMENT);
        tabBar.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));

        signInTabBtn = new RoundedButton("Sign In", RoundedButton.Variant.PRIMARY);
        registerTabBtn = new RoundedButton("Register with USN", RoundedButton.Variant.SOFT_BLUE);
        signInTabBtn.addActionListener(e -> switchMode(CARD_SIGN_IN));
        registerTabBtn.addActionListener(e -> switchMode(CARD_REGISTER));
        tabBar.add(signInTabBtn);
        tabBar.add(registerTabBtn);

        alertBanner = new AlertBanner();
        alertBanner.setAlignmentX(LEFT_ALIGNMENT);

        // Sign In Card
        JPanel signInPanel = new JPanel();
        signInPanel.setOpaque(false);
        signInPanel.setLayout(new BoxLayout(signInPanel, BoxLayout.Y_AXIS));

        JLabel roleLbl = UiUtils.createFieldLabel("Sign In As");
        roleLbl.setAlignmentX(LEFT_ALIGNMENT);
        roleCombo = new JComboBox<>(new String[]{ROLE_AUTO, ROLE_STUDENT, ROLE_ADMIN});
        roleCombo.setFont(AppTheme.FONT_BODY);
        roleCombo.setBackground(Color.WHITE);
        roleCombo.putClientProperty("FlatLaf.style", "arc: 10");
        roleCombo.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        roleCombo.setAlignmentX(LEFT_ALIGNMENT);

        JLabel userLbl = UiUtils.createFieldLabel("Username, Email, or USN");
        userLbl.setAlignmentX(LEFT_ALIGNMENT);
        identifierField = UiUtils.createTextField(24, "e.g., trishulbyneravana123@gmail.com or 1MS22CS001");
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

        loginBtn = new RoundedButton(
                "Login", AppIcons.of(AppIcons.Kind.LOCK, 15, Color.WHITE), RoundedButton.Variant.PRIMARY);
        loginBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 42));
        loginBtn.setAlignmentX(LEFT_ALIGNMENT);
        loginBtn.addActionListener(e -> performLogin());

        RoundedButton registerBtn = new RoundedButton(
                "New Student? Register with USN", AppIcons.of(AppIcons.Kind.USER, 15, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        registerBtn.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        registerBtn.setAlignmentX(LEFT_ALIGNMENT);
        registerBtn.addActionListener(e -> switchMode(CARD_REGISTER));

        // Demo Quick-Fill Panel
        RoundedPanel demoBox = new RoundedPanel(10, AppTheme.LIGHT_BLUE_BG, AppTheme.LIGHT_BLUE_BORDER);
        demoBox.setLayout(new BoxLayout(demoBox, BoxLayout.Y_AXIS));
        demoBox.setBorder(new EmptyBorder(10, 12, 10, 12));
        demoBox.setAlignmentX(LEFT_ALIGNMENT);
        demoBox.setMaximumSize(new Dimension(Integer.MAX_VALUE, 94));

        JLabel demoTitle = new JLabel("Quick Demo Credentials");
        demoTitle.setFont(AppTheme.FONT_SMALL_BOLD);
        demoTitle.setForeground(AppTheme.NAVY_PRIMARY);

        JLabel demoInfo = new JLabel("Admin Gmail: trishulbyneravana123@gmail.com / admin123  •  Student: alice / student123");
        demoInfo.setFont(AppTheme.FONT_SMALL);
        demoInfo.setForeground(AppTheme.TEXT_SECONDARY);
        demoInfo.setToolTipText("Authorized Admin Emails: meghan.dc19@gmail.com, trishulbyneravana123@gmail.com, adithyapy23@gmail.com");

        JPanel demoActions = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 4));
        demoActions.setOpaque(false);
        RoundedButton fillAdminBtn = new RoundedButton("Fill Admin", RoundedButton.Variant.OUTLINE);
        fillAdminBtn.setFont(AppTheme.FONT_SMALL_BOLD);
        fillAdminBtn.setBorder(new EmptyBorder(4, 10, 4, 10));
        fillAdminBtn.addActionListener(e -> {
            roleCombo.setSelectedItem(ROLE_ADMIN);
            identifierField.setText("trishulbyneravana123@gmail.com");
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

        signInPanel.add(roleLbl);
        signInPanel.add(Box.createVerticalStrut(4));
        signInPanel.add(roleCombo);
        signInPanel.add(Box.createVerticalStrut(10));
        signInPanel.add(userLbl);
        signInPanel.add(Box.createVerticalStrut(4));
        signInPanel.add(identifierField);
        signInPanel.add(Box.createVerticalStrut(10));
        signInPanel.add(passLbl);
        signInPanel.add(Box.createVerticalStrut(4));
        signInPanel.add(passwordField);
        signInPanel.add(Box.createVerticalStrut(6));
        signInPanel.add(showPassCheck);
        signInPanel.add(Box.createVerticalStrut(12));
        signInPanel.add(loginBtn);
        signInPanel.add(Box.createVerticalStrut(8));
        signInPanel.add(registerBtn);
        signInPanel.add(Box.createVerticalStrut(12));
        signInPanel.add(demoBox);

        // Register Card (inline in Login page)
        registrationPanel = new StudentRegistrationFormPanel(
                authService,
                alertBanner,
                "Back to Sign In",
                () -> switchMode(CARD_SIGN_IN),
                created -> {
                    roleCombo.setSelectedItem(ROLE_STUDENT);
                    identifierField.setText(created.getUsn() != null ? created.getUsn() : created.getEmail());
                    passwordField.setText("");
                    switchMode(CARD_SIGN_IN);
                    passwordField.requestFocusInWindow();
                }
        );

        cardLayout = new CardLayout();
        cardPanel = new JPanel(cardLayout);
        cardPanel.setOpaque(false);
        cardPanel.setAlignmentX(LEFT_ALIGNMENT);
        cardPanel.add(signInPanel, CARD_SIGN_IN);
        cardPanel.add(registrationPanel, CARD_REGISTER);

        formCard.add(appTitle);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(headerLabel);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(subLabel);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(tabBar);
        formCard.add(Box.createVerticalStrut(8));
        formCard.add(alertBanner);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(cardPanel);

        rightWrapper.add(formCard);
        add(rightWrapper, BorderLayout.CENTER);

        switchMode(CARD_SIGN_IN);
    }

    private void switchMode(String card) {
        alertBanner.clear();
        cardLayout.show(cardPanel, card);
        boolean isSignIn = CARD_SIGN_IN.equals(card);
        if (isSignIn) {
            setTitle("Online Examination System — Sign In");
            headerLabel.setText("Sign In to Your Account");
            subLabel.setText("Enter your Username, Email, or USN below to access your portal.");
            signInTabBtn.setVariant(RoundedButton.Variant.PRIMARY);
            registerTabBtn.setVariant(RoundedButton.Variant.SOFT_BLUE);
            getRootPane().setDefaultButton(loginBtn);
        } else {
            setTitle("Online Examination System — Register with USN");
            headerLabel.setText("Student Registration (USN)");
            subLabel.setText("Register using your University Seat Number (USN) to access exams.");
            signInTabBtn.setVariant(RoundedButton.Variant.SOFT_BLUE);
            registerTabBtn.setVariant(RoundedButton.Variant.PRIMARY);
            getRootPane().setDefaultButton(registrationPanel.getSubmitButton());
        }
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
