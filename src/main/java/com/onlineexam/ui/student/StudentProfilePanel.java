package com.onlineexam.ui.student;

import com.onlineexam.model.User;
import com.onlineexam.service.AuthService;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JPasswordField;
import javax.swing.JTextField;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.GridLayout;
import java.util.function.Consumer;

/**
 * Student Profile management panel supporting permitted profile updates and password changes.
 */
public class StudentProfilePanel extends JPanel {
    private User student;

    public StudentProfilePanel(User initialStudent, AuthService authService, Consumer<User> onProfileUpdated) {
        this.student = initialStudent;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout());
        setBorder(new EmptyBorder(24, 28, 24, 28));

        JPanel twoCol = new JPanel(new GridLayout(1, 2, 20, 0));
        twoCol.setOpaque(false);

        // Left: Student Profile Details & Permitted Edits
        RoundedPanel infoCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        infoCard.setLayout(new BoxLayout(infoCard, BoxLayout.Y_AXIS));
        infoCard.setBorder(new EmptyBorder(24, 26, 24, 26));

        JLabel infoTitle = new JLabel("Student Profile Details",
                AppIcons.of(AppIcons.Kind.USER, 18, AppTheme.NAVY_PRIMARY), JLabel.LEFT);
        infoTitle.setIconTextGap(8);
        infoTitle.setFont(AppTheme.FONT_H2);
        infoTitle.setForeground(AppTheme.NAVY_DARK);
        infoTitle.setAlignmentX(LEFT_ALIGNMENT);

        JLabel infoSub = new JLabel("Update your permitted personal details below. Role and username are fixed.");
        infoSub.setFont(AppTheme.FONT_SMALL);
        infoSub.setForeground(AppTheme.TEXT_SECONDARY);
        infoSub.setAlignmentX(LEFT_ALIGNMENT);

        JTextField fullNameField = UiUtils.createTextField(20, "Enter your full name");
        JTextField usnField = UiUtils.createTextField(20, "e.g., 1MS22CS045");
        JTextField emailField = UiUtils.createTextField(20, "Enter your email address");
        Dimension max = new Dimension(Integer.MAX_VALUE, 38);
        fullNameField.setMaximumSize(max);
        usnField.setMaximumSize(max);
        emailField.setMaximumSize(max);
        fullNameField.setAlignmentX(LEFT_ALIGNMENT);
        usnField.setAlignmentX(LEFT_ALIGNMENT);
        emailField.setAlignmentX(LEFT_ALIGNMENT);
        fullNameField.setText(student.getFullName());
        usnField.setText(student.getUsn() != null ? student.getUsn() : "");
        emailField.setText(student.getEmail());

        RoundedButton saveProfileBtn = new RoundedButton(
                "Save Profile Changes", AppIcons.of(AppIcons.Kind.CHECK_CIRCLE, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        saveProfileBtn.setAlignmentX(LEFT_ALIGNMENT);
        saveProfileBtn.addActionListener(e -> {
            if (!UiUtils.showConfirm(this, "Update Profile", "Save changes to your profile details?")) {
                return;
            }
            try {
                User updated = authService.updateOwnProfile(
                        student.getId(),
                        fullNameField.getText(),
                        emailField.getText(),
                        usnField.getText()
                );
                this.student = updated;
                fullNameField.setText(updated.getFullName());
                usnField.setText(updated.getUsn() != null ? updated.getUsn() : "");
                emailField.setText(updated.getEmail());
                if (onProfileUpdated != null) {
                    onProfileUpdated.accept(updated);
                }
                UiUtils.showInfo(this, "Profile Updated", "Your student profile has been updated.");
            } catch (IllegalArgumentException | SecurityException ex) {
                UiUtils.showError(this, ex.getMessage());
            } catch (Exception ex) {
                UiUtils.showError(this, "Could not update profile: " + ex.getMessage());
            }
        });

        infoCard.add(infoTitle);
        infoCard.add(Box.createVerticalStrut(4));
        infoCard.add(infoSub);
        infoCard.add(Box.createVerticalStrut(16));
        addTextField(infoCard, "Full Name", fullNameField);
        addTextField(infoCard, "USN (University Seat Number)", usnField);
        addTextField(infoCard, "Email Address", emailField);
        infoCard.add(createReadOnlyRow("Username (Read-Only)", student.getUsername()));
        infoCard.add(Box.createVerticalStrut(10));
        infoCard.add(createReadOnlyRow("Account Role (Read-Only)", student.getRoleDisplayName()));
        infoCard.add(Box.createVerticalStrut(10));
        infoCard.add(createReadOnlyRow("Member Since", UiUtils.formatDateTime(student.getCreatedAt())));
        infoCard.add(Box.createVerticalStrut(16));
        infoCard.add(saveProfileBtn);
        infoCard.add(Box.createVerticalGlue());

        // Right: Change Password Card
        RoundedPanel passCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        passCard.setLayout(new BoxLayout(passCard, BoxLayout.Y_AXIS));
        passCard.setBorder(new EmptyBorder(24, 26, 24, 26));

        JLabel passTitle = new JLabel("Change Password",
                AppIcons.of(AppIcons.Kind.LOCK, 18, AppTheme.NAVY_PRIMARY), JLabel.LEFT);
        passTitle.setIconTextGap(8);
        passTitle.setFont(AppTheme.FONT_H2);
        passTitle.setForeground(AppTheme.NAVY_DARK);
        passTitle.setAlignmentX(LEFT_ALIGNMENT);

        JPasswordField currentField = UiUtils.createPasswordField(20, "Current password");
        JPasswordField newField = UiUtils.createPasswordField(20, "Minimum 6 characters");
        JPasswordField confirmField = UiUtils.createPasswordField(20, "Confirm new password");
        currentField.setMaximumSize(max);
        newField.setMaximumSize(max);
        confirmField.setMaximumSize(max);
        currentField.setAlignmentX(LEFT_ALIGNMENT);
        newField.setAlignmentX(LEFT_ALIGNMENT);
        confirmField.setAlignmentX(LEFT_ALIGNMENT);

        RoundedButton updateBtn = new RoundedButton(
                "Update Password", AppIcons.of(AppIcons.Kind.LOCK, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        updateBtn.setAlignmentX(LEFT_ALIGNMENT);
        updateBtn.addActionListener(e -> {
            try {
                authService.changeOwnPassword(
                        student.getId(),
                        new String(currentField.getPassword()),
                        new String(newField.getPassword()),
                        new String(confirmField.getPassword())
                );
                currentField.setText("");
                newField.setText("");
                confirmField.setText("");
                UiUtils.showInfo(this, "Password Changed", "Your password has been updated securely.");
            } catch (IllegalArgumentException | SecurityException ex) {
                UiUtils.showError(this, ex.getMessage());
            } catch (Exception ex) {
                UiUtils.showError(this, "Could not update password: " + ex.getMessage());
            }
        });

        passCard.add(passTitle);
        passCard.add(Box.createVerticalStrut(18));
        addTextField(passCard, "Current Password", currentField);
        addTextField(passCard, "New Password (min 6 chars)", newField);
        addTextField(passCard, "Confirm New Password", confirmField);
        passCard.add(Box.createVerticalStrut(8));
        passCard.add(updateBtn);
        passCard.add(Box.createVerticalGlue());

        twoCol.add(infoCard);
        twoCol.add(passCard);

        JPanel topAlign = new JPanel(new BorderLayout());
        topAlign.setOpaque(false);
        topAlign.add(twoCol, BorderLayout.NORTH);
        add(topAlign, BorderLayout.CENTER);
    }

    private JPanel createReadOnlyRow(String label, String value) {
        JPanel row = new JPanel();
        row.setOpaque(false);
        row.setLayout(new BoxLayout(row, BoxLayout.Y_AXIS));
        row.setAlignmentX(LEFT_ALIGNMENT);

        JLabel l = new JLabel(label.toUpperCase());
        l.setFont(AppTheme.FONT_SMALL_BOLD);
        l.setForeground(AppTheme.TEXT_MUTED);

        JLabel v = new JLabel(value);
        v.setFont(AppTheme.FONT_BODY_BOLD);
        v.setForeground(AppTheme.TEXT_PRIMARY);

        row.add(l);
        row.add(Box.createVerticalStrut(2));
        row.add(v);
        return row;
    }

    private void addTextField(JPanel parent, String label, JTextField field) {
        JLabel l = UiUtils.createFieldLabel(label);
        l.setAlignmentX(LEFT_ALIGNMENT);
        parent.add(l);
        parent.add(Box.createVerticalStrut(4));
        parent.add(field);
        parent.add(Box.createVerticalStrut(12));
    }
}
