package com.onlineexam.ui.auth;

import com.onlineexam.service.AuthService;
import com.onlineexam.ui.AppNavigator;
import com.onlineexam.ui.components.AlertBanner;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.GridBagLayout;

/**
 * Separate Student Registration screen with USN, rounded inputs, validation alerts, and clean layout.
 */
public class RegisterFrame extends JFrame {

    public RegisterFrame() {
        super("Online Examination System — Student Registration");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(960, 690));
        setSize(1020, 720);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());

        add(new AuthBrandingPanel(
                "Create Your<br/>Student Account",
                "Register with your USN in seconds to access published examinations, track your scores, and review explanations."
        ), BorderLayout.WEST);

        JPanel rightWrapper = new JPanel(new GridBagLayout());
        rightWrapper.setBackground(AppTheme.BG_CANVAS);
        rightWrapper.setBorder(new EmptyBorder(20, 28, 20, 28));

        RoundedPanel formCard = new RoundedPanel(16, Color.WHITE, AppTheme.BORDER_SUBTLE);
        formCard.setLayout(new BoxLayout(formCard, BoxLayout.Y_AXIS));
        formCard.setBorder(new EmptyBorder(24, 32, 22, 32));
        formCard.setPreferredSize(new Dimension(470, 610));

        JLabel tag = new JLabel("STUDENT ENROLLMENT");
        tag.setFont(AppTheme.FONT_SMALL_BOLD);
        tag.setForeground(AppTheme.BLUE_ACCENT);
        tag.setAlignmentX(LEFT_ALIGNMENT);

        JLabel header = new JLabel("Student Registration");
        header.setFont(AppTheme.FONT_H1);
        header.setForeground(AppTheme.NAVY_DARK);
        header.setAlignmentX(LEFT_ALIGNMENT);

        JLabel sub = new JLabel("Register using your USN. Passwords are salted and hashed with PBKDF2-SHA256.");
        sub.setFont(AppTheme.FONT_SMALL);
        sub.setForeground(AppTheme.TEXT_SECONDARY);
        sub.setAlignmentX(LEFT_ALIGNMENT);

        AlertBanner alertBanner = new AlertBanner();
        alertBanner.setAlignmentX(LEFT_ALIGNMENT);

        StudentRegistrationFormPanel formPanel = new StudentRegistrationFormPanel(
                new AuthService(),
                alertBanner,
                "Already have an account? Sign In",
                () -> {
                    dispose();
                    AppNavigator.openLogin("");
                },
                created -> {
                    dispose();
                    AppNavigator.openLogin(created.getUsn() != null ? created.getUsn() : created.getEmail());
                }
        );
        formPanel.setAlignmentX(LEFT_ALIGNMENT);
        getRootPane().setDefaultButton(formPanel.getSubmitButton());

        formCard.add(tag);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(header);
        formCard.add(Box.createVerticalStrut(4));
        formCard.add(sub);
        formCard.add(Box.createVerticalStrut(10));
        formCard.add(alertBanner);
        formCard.add(Box.createVerticalStrut(6));
        formCard.add(formPanel);

        rightWrapper.add(formCard);
        add(rightWrapper, BorderLayout.CENTER);
    }
}
