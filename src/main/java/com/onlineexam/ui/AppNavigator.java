package com.onlineexam.ui;

import com.onlineexam.model.Role;
import com.onlineexam.model.User;
import com.onlineexam.service.SessionManager;
import com.onlineexam.ui.admin.AdminDashboardFrame;
import com.onlineexam.ui.auth.LoginFrame;
import com.onlineexam.ui.auth.RegisterFrame;
import com.onlineexam.ui.student.StudentDashboardFrame;

import javax.swing.SwingUtilities;

/**
 * Coordinates top-level window transitions between Login, Registration, Admin, and Student portals.
 */
public final class AppNavigator {

    private AppNavigator() {
    }

    public static void openLogin(String prefilledUsername) {
        SwingUtilities.invokeLater(() -> new LoginFrame(prefilledUsername).setVisible(true));
    }

    public static void openRegister() {
        SwingUtilities.invokeLater(() -> new RegisterFrame().setVisible(true));
    }

    public static void openDashboard(User user) {
        SessionManager session = SessionManager.getInstance();
        if (!session.isAuthenticated() || session.getCurrentUser().map(u -> u.getId() != user.getId()).orElse(true)) {
            session.startSession(user);
        }
        SwingUtilities.invokeLater(() -> {
            if (user.getRole() == Role.ADMIN) {
                new AdminDashboardFrame(user).setVisible(true);
            } else {
                new StudentDashboardFrame(user).setVisible(true);
            }
        });
    }
}
