package com.onlineexam;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.ui.AppNavigator;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JOptionPane;
import javax.swing.SwingUtilities;

/**
 * Application entry point for the Online Examination System desktop application.
 */
public final class App {

    private App() {
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                AppTheme.setupLookAndFeel();
                DatabaseManager.initializeDatabase();
                AppNavigator.openLogin("");
            } catch (Exception ex) {
                ex.printStackTrace();
                JOptionPane.showMessageDialog(null,
                        "Failed to start Online Examination System:\n" + ex.getMessage(),
                        "Startup Error",
                        JOptionPane.ERROR_MESSAGE);
                System.exit(1);
            }
        });
    }
}
