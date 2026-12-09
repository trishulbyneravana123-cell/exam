package com.onlineexam.ui.components;

import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPasswordField;
import javax.swing.JTextArea;
import javax.swing.JTextField;
import java.awt.Color;
import java.awt.Component;
import java.awt.Dimension;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Shared Swing input factories and styled feedback dialog helpers.
 */
public final class UiUtils {
    private static final DateTimeFormatter DISPLAY_DT = DateTimeFormatter.ofPattern("MMM dd, yyyy  HH:mm");

    private UiUtils() {
    }

    public static String formatDateTime(LocalDateTime dt) {
        return dt == null ? "-" : dt.format(DISPLAY_DT);
    }

    public static void showError(Component parent, String message) {
        JOptionPane.showMessageDialog(parent, message, "Error",
                JOptionPane.ERROR_MESSAGE, AppIcons.of(AppIcons.Kind.ERROR_CIRCLE, 32, new Color(220, 38, 38)));
    }

    public static void showWarning(Component parent, String title, String message) {
        JOptionPane.showMessageDialog(parent, message, title,
                JOptionPane.WARNING_MESSAGE, AppIcons.of(AppIcons.Kind.ALERT_TRIANGLE, 32, AppTheme.WARNING_TEXT));
    }

    public static void showInfo(Component parent, String title, String message) {
        JOptionPane.showMessageDialog(parent, message, title,
                JOptionPane.INFORMATION_MESSAGE, AppIcons.of(AppIcons.Kind.CHECK_CIRCLE, 32, AppTheme.SUCCESS_TEXT));
    }

    public static boolean showConfirm(Component parent, String title, String message) {
        int choice = JOptionPane.showConfirmDialog(parent, message, title,
                JOptionPane.YES_NO_OPTION, JOptionPane.QUESTION_MESSAGE,
                AppIcons.of(AppIcons.Kind.INFO_CIRCLE, 32, AppTheme.BLUE_ACCENT));
        return choice == JOptionPane.YES_OPTION;
    }

    public static JLabel createFieldLabel(String text) {
        JLabel label = new JLabel(text);
        label.setFont(AppTheme.FONT_SMALL_BOLD);
        label.setForeground(AppTheme.NAVY_PRIMARY);
        return label;
    }

    public static JTextField createTextField(int columns) {
        return createTextField(columns, null);
    }

    public static JTextField createTextField(int columns, String placeholder) {
        JTextField field = new JTextField(columns);
        field.setFont(AppTheme.FONT_BODY);
        field.setForeground(AppTheme.TEXT_PRIMARY);
        field.setBackground(Color.WHITE);
        field.setPreferredSize(new Dimension(260, 38));
        field.putClientProperty("JComponent.roundRect", true);
        field.putClientProperty("FlatLaf.style", "arc: 10; borderWidth: 1; focusWidth: 2");
        if (placeholder != null && !placeholder.isBlank()) {
            field.putClientProperty("JTextField.placeholderText", placeholder);
        }
        return field;
    }

    public static JTextField createSearchField(int columns, String placeholder) {
        JTextField field = createTextField(columns, placeholder);
        field.putClientProperty("JTextField.leadingIcon", AppIcons.of(AppIcons.Kind.SEARCH, 15, AppTheme.TEXT_MUTED));
        field.putClientProperty("JTextField.showClearButton", true);
        return field;
    }

    public static JPasswordField createPasswordField(int columns) {
        return createPasswordField(columns, null);
    }

    public static JPasswordField createPasswordField(int columns, String placeholder) {
        JPasswordField field = new JPasswordField(columns);
        field.setFont(AppTheme.FONT_BODY);
        field.setForeground(AppTheme.TEXT_PRIMARY);
        field.setBackground(Color.WHITE);
        field.setPreferredSize(new Dimension(260, 38));
        field.putClientProperty("FlatLaf.style", "arc: 10; borderWidth: 1; focusWidth: 2");
        if (placeholder != null && !placeholder.isBlank()) {
            field.putClientProperty("JTextField.placeholderText", placeholder);
        }
        return field;
    }

    public static JTextArea createTextArea(int rows, int cols) {
        JTextArea area = new JTextArea(rows, cols);
        area.setFont(AppTheme.FONT_BODY);
        area.setForeground(AppTheme.TEXT_PRIMARY);
        area.setBackground(Color.WHITE);
        area.setLineWrap(true);
        area.setWrapStyleWord(true);
        area.setBorder(BorderFactory.createEmptyBorder(8, 12, 8, 12));
        return area;
    }
}
