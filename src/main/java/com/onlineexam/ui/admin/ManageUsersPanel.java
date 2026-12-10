package com.onlineexam.ui.admin;

import com.onlineexam.model.Role;
import com.onlineexam.model.User;
import com.onlineexam.service.AuthService;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JComboBox;
import javax.swing.JDialog;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JPasswordField;
import javax.swing.JTextField;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;
import javax.swing.event.DocumentEvent;
import javax.swing.event.DocumentListener;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.util.ArrayList;
import java.util.List;

/**
 * Admin Student & User Management panel supporting search, role filtering,
 * student details inspection, user creation, status toggling, and password reset.
 */
public class ManageUsersPanel extends JPanel {
    private static final String FILTER_STUDENTS = "Registered Students";
    private static final String FILTER_ALL = "All Users";
    private static final String FILTER_ADMINS = "Administrators";

    private final AuthService authService;
    private final ResultService resultService;
    private final User actingAdmin;
    private final DefaultTableModel tableModel;
    private final ModernTable table;
    private final JTextField searchField;
    private final JComboBox<String> roleFilterCombo;

    private List<User> allUsers = new ArrayList<>();
    private List<User> displayedUsers = new ArrayList<>();

    public ManageUsersPanel(AuthService authService, ResultService resultService, User actingAdmin) {
        this.authService = authService;
        this.resultService = resultService;
        this.actingAdmin = actingAdmin;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 16));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        RoundedPanel toolbar = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        toolbar.setLayout(new BorderLayout(12, 8));
        toolbar.setBorder(new EmptyBorder(14, 18, 14, 18));

        JPanel filters = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 0));
        filters.setOpaque(false);

        JLabel viewLbl = new JLabel("Show:");
        viewLbl.setFont(AppTheme.FONT_BODY_BOLD);
        viewLbl.setForeground(AppTheme.NAVY_PRIMARY);
        roleFilterCombo = new JComboBox<>(new String[]{FILTER_STUDENTS, FILTER_ALL, FILTER_ADMINS});
        roleFilterCombo.setPreferredSize(new Dimension(175, 36));
        roleFilterCombo.addActionListener(e -> applyFilter());

        searchField = UiUtils.createSearchField(16, "Search name, USN, username, or email...");
        searchField.setPreferredSize(new Dimension(235, 38));
        searchField.getDocument().addDocumentListener(new DocumentListener() {
            @Override public void insertUpdate(DocumentEvent e) { applyFilter(); }
            @Override public void removeUpdate(DocumentEvent e) { applyFilter(); }
            @Override public void changedUpdate(DocumentEvent e) { applyFilter(); }
        });

        filters.add(viewLbl);
        filters.add(roleFilterCombo);
        filters.add(searchField);

        JPanel actions = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        actions.setOpaque(false);

        RoundedButton detailsBtn = new RoundedButton(
                "View Details", AppIcons.of(AppIcons.Kind.USER, 14, Color.WHITE), RoundedButton.Variant.ACCENT);
        detailsBtn.addActionListener(e -> onViewDetails());

        RoundedButton addBtn = new RoundedButton(
                "Add User", AppIcons.of(AppIcons.Kind.PLUS, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        addBtn.addActionListener(e -> onAddUser());

        RoundedButton toggleBtn = new RoundedButton(
                "Toggle Active", AppIcons.of(AppIcons.Kind.TOGGLE, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        toggleBtn.addActionListener(e -> onToggleActive());

        RoundedButton resetPassBtn = new RoundedButton(
                "Reset Password", AppIcons.of(AppIcons.Kind.LOCK, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        resetPassBtn.addActionListener(e -> onResetPassword());

        actions.add(detailsBtn);
        actions.add(addBtn);
        actions.add(toggleBtn);
        actions.add(resetPassBtn);

        toolbar.add(filters, BorderLayout.WEST);
        toolbar.add(actions, BorderLayout.EAST);
        add(toolbar, BorderLayout.NORTH);

        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout());
        tableCard.setBorder(new EmptyBorder(16, 18, 16, 18));

        String[] cols = {"ID", "Full Name", "USN", "Username", "Email", "Role", "Status", "Registered At"};
        tableModel = new DefaultTableModel(cols, 0) {
            @Override public boolean isCellEditable(int row, int column) { return false; }
        };
        table = new ModernTable(tableModel);
        table.getColumnModel().getColumn(0).setPreferredWidth(45);
        table.getColumnModel().getColumn(5).setCellRenderer(new ModernTable.StatusBadgeRenderer());
        table.getColumnModel().getColumn(6).setCellRenderer(new ModernTable.StatusBadgeRenderer());
        table.addMouseListener(new MouseAdapter() {
            @Override
            public void mouseClicked(MouseEvent e) {
                if (e.getClickCount() == 2 && table.getSelectedRow() >= 0) {
                    onViewDetails();
                }
            }
        });

        tableCard.add(ModernTable.wrapInScrollPane(table), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    public void refreshData() {
        try {
            allUsers = authService.getAllUsers();
            applyFilter();
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load users: " + ex.getMessage());
        }
    }

    private void applyFilter() {
        String filterMode = (String) roleFilterCombo.getSelectedItem();
        String query = searchField.getText() == null ? "" : searchField.getText().trim().toLowerCase();

        displayedUsers = new ArrayList<>();
        tableModel.setRowCount(0);
        for (User u : allUsers) {
            boolean matchesRole = switch (filterMode == null ? FILTER_ALL : filterMode) {
                case FILTER_STUDENTS -> u.getRole() == Role.STUDENT;
                case FILTER_ADMINS -> u.getRole() == Role.ADMIN;
                default -> true;
            };
            boolean matchesSearch = query.isEmpty()
                    || u.getFullName().toLowerCase().contains(query)
                    || (u.getUsn() != null && u.getUsn().toLowerCase().contains(query))
                    || u.getUsername().toLowerCase().contains(query)
                    || u.getEmail().toLowerCase().contains(query);

            if (matchesRole && matchesSearch) {
                displayedUsers.add(u);
                tableModel.addRow(new Object[]{
                        u.getId(),
                        u.getFullName(),
                        (u.getUsn() != null && !u.getUsn().isBlank()) ? u.getUsn() : "—",
                        u.getUsername(),
                        u.getEmail(),
                        u.getRole().name(),
                        u.isActive() ? "ACTIVE" : "DISABLED",
                        UiUtils.formatDateTime(u.getCreatedAt())
                });
            }
        }
    }

    private User getSelectedUser() {
        int row = table.getSelectedRow();
        if (row < 0 || row >= displayedUsers.size()) {
            UiUtils.showError(this, "Please select a student or user from the table first.");
            return null;
        }
        return displayedUsers.get(row);
    }

    private void onViewDetails() {
        User selected = getSelectedUser();
        if (selected == null) return;
        new StudentDetailsDialog(SwingUtilities.getWindowAncestor(this), selected, resultService).setVisible(true);
    }

    private void onAddUser() {
        JDialog dlg = new JDialog(SwingUtilities.getWindowAncestor(this), "Create User Account",
                JDialog.ModalityType.APPLICATION_MODAL);
        dlg.setSize(450, 535);
        dlg.setResizable(false);
        dlg.setLocationRelativeTo(this);
        dlg.setLayout(new BorderLayout());

        JPanel form = new JPanel();
        form.setBackground(Color.WHITE);
        form.setLayout(new BoxLayout(form, BoxLayout.Y_AXIS));
        form.setBorder(new EmptyBorder(20, 24, 16, 24));

        JTextField nameField = UiUtils.createTextField(20);
        JTextField usnField = UiUtils.createTextField(20, "e.g., 1MS22CS045 (optional for Admin)");
        JTextField userField = UiUtils.createTextField(20);
        JTextField emailField = UiUtils.createTextField(20);
        JComboBox<Role> roleCombo = new JComboBox<>(Role.values());
        roleCombo.setSelectedItem(Role.STUDENT);
        JPasswordField passField = UiUtils.createPasswordField(20);
        JPasswordField confirmField = UiUtils.createPasswordField(20);

        Dimension max = new Dimension(Integer.MAX_VALUE, 36);
        nameField.setMaximumSize(max);
        usnField.setMaximumSize(max);
        userField.setMaximumSize(max);
        emailField.setMaximumSize(max);
        roleCombo.setMaximumSize(max);
        passField.setMaximumSize(max);
        confirmField.setMaximumSize(max);

        addRow(form, "Full Name", nameField);
        addRow(form, "USN (University Seat Number)", usnField);
        addRow(form, "Username", userField);
        addRow(form, "Email", emailField);
        JLabel rLbl = UiUtils.createFieldLabel("Role");
        rLbl.setAlignmentX(LEFT_ALIGNMENT);
        roleCombo.setAlignmentX(LEFT_ALIGNMENT);
        form.add(rLbl);
        form.add(Box.createVerticalStrut(4));
        form.add(roleCombo);
        form.add(Box.createVerticalStrut(10));
        addRow(form, "Password (min 6 chars)", passField);
        addRow(form, "Confirm Password", confirmField);

        JPanel footer = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 12));
        footer.setBackground(AppTheme.BG_CANVAS);
        RoundedButton cancelBtn = new RoundedButton("Cancel", RoundedButton.Variant.OUTLINE);
        cancelBtn.addActionListener(e -> dlg.dispose());
        RoundedButton saveBtn = new RoundedButton("Create User", RoundedButton.Variant.PRIMARY);
        saveBtn.addActionListener(e -> {
            try {
                authService.createUser(
                        nameField.getText(),
                        userField.getText(),
                        usnField.getText(),
                        emailField.getText(),
                        new String(passField.getPassword()),
                        new String(confirmField.getPassword()),
                        (Role) roleCombo.getSelectedItem()
                );
                dlg.dispose();
                refreshData();
            } catch (IllegalArgumentException ex) {
                UiUtils.showError(dlg, ex.getMessage());
            } catch (Exception ex) {
                UiUtils.showError(dlg, "Database error: " + ex.getMessage());
            }
        });
        footer.add(cancelBtn);
        footer.add(saveBtn);

        dlg.add(form, BorderLayout.CENTER);
        dlg.add(footer, BorderLayout.SOUTH);
        dlg.setVisible(true);
    }

    private void addRow(JPanel parent, String label, JTextField field) {
        JLabel l = UiUtils.createFieldLabel(label);
        l.setAlignmentX(LEFT_ALIGNMENT);
        field.setAlignmentX(LEFT_ALIGNMENT);
        parent.add(l);
        parent.add(Box.createVerticalStrut(4));
        parent.add(field);
        parent.add(Box.createVerticalStrut(10));
    }

    private void onToggleActive() {
        User u = getSelectedUser();
        if (u == null) return;
        boolean next = !u.isActive();
        String action = next ? "Activate" : "Deactivate";
        if (!UiUtils.showConfirm(this, "Confirm Account Status",
                action + " account for '" + u.getFullName() + "' (" + u.getUsername() + ")?")) {
            return;
        }
        try {
            authService.setUserActive(u.getId(), next, actingAdmin.getId());
            refreshData();
        } catch (IllegalArgumentException ex) {
            UiUtils.showError(this, ex.getMessage());
        } catch (Exception ex) {
            UiUtils.showError(this, "Could not update user status: " + ex.getMessage());
        }
    }

    private void onResetPassword() {
        User u = getSelectedUser();
        if (u == null) return;

        JDialog dlg = new JDialog(SwingUtilities.getWindowAncestor(this),
                "Reset Password — " + u.getUsername(), JDialog.ModalityType.APPLICATION_MODAL);
        dlg.setSize(400, 250);
        dlg.setResizable(false);
        dlg.setLocationRelativeTo(this);
        dlg.setLayout(new BorderLayout());

        JPanel form = new JPanel();
        form.setBackground(Color.WHITE);
        form.setLayout(new BoxLayout(form, BoxLayout.Y_AXIS));
        form.setBorder(new EmptyBorder(20, 24, 16, 24));

        JPasswordField newPass = UiUtils.createPasswordField(20);
        JPasswordField confirmPass = UiUtils.createPasswordField(20);
        newPass.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));
        confirmPass.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));

        addRow(form, "New Password (min 6 chars)", newPass);
        addRow(form, "Confirm New Password", confirmPass);

        JPanel footer = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 12));
        footer.setBackground(AppTheme.BG_CANVAS);
        RoundedButton cancel = new RoundedButton("Cancel", RoundedButton.Variant.OUTLINE);
        cancel.addActionListener(e -> dlg.dispose());
        RoundedButton save = new RoundedButton("Update Password", RoundedButton.Variant.PRIMARY);
        save.addActionListener(e -> {
            try {
                authService.adminResetPassword(u.getId(),
                        new String(newPass.getPassword()),
                        new String(confirmPass.getPassword()));
                dlg.dispose();
                UiUtils.showInfo(this, "Password Updated", "Password reset successfully for " + u.getUsername() + ".");
            } catch (IllegalArgumentException ex) {
                UiUtils.showError(dlg, ex.getMessage());
            } catch (Exception ex) {
                UiUtils.showError(dlg, "Failed to reset password: " + ex.getMessage());
            }
        });
        footer.add(cancel);
        footer.add(save);

        dlg.add(form, BorderLayout.CENTER);
        dlg.add(footer, BorderLayout.SOUTH);
        dlg.setVisible(true);
    }
}
