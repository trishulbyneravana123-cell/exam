package com.onlineexam.ui.components;

import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;

/**
 * Reusable inline feedback banner for success, warning, error, and informational messages.
 */
public class AlertBanner extends RoundedPanel {
    public enum Level {
        SUCCESS,
        WARNING,
        ERROR,
        INFO
    }

    private final JLabel iconLabel;
    private final JLabel messageLabel;

    public AlertBanner() {
        super(10, AppTheme.DANGER_BG, AppTheme.DANGER_BORDER);
        setLayout(new BorderLayout(10, 0));
        setBorder(new EmptyBorder(9, 12, 9, 12));
        setVisible(false);

        iconLabel = new JLabel();
        iconLabel.setVerticalAlignment(JLabel.TOP);

        JPanel textWrap = new JPanel();
        textWrap.setOpaque(false);
        textWrap.setLayout(new BoxLayout(textWrap, BoxLayout.Y_AXIS));
        messageLabel = new JLabel();
        messageLabel.setFont(AppTheme.FONT_SMALL_BOLD);
        textWrap.add(Box.createVerticalStrut(1));
        textWrap.add(messageLabel);

        add(iconLabel, BorderLayout.WEST);
        add(textWrap, BorderLayout.CENTER);
        setMaximumSize(new Dimension(Integer.MAX_VALUE, 90));
    }

    public void showMessage(Level level, String message, int maxWidthPx) {
        Color bg;
        Color border;
        Color fg;
        AppIcons.Kind iconKind;
        switch (level) {
            case SUCCESS -> {
                bg = AppTheme.SUCCESS_BG;
                border = AppTheme.SUCCESS_BORDER;
                fg = AppTheme.SUCCESS_TEXT;
                iconKind = AppIcons.Kind.CHECK_CIRCLE;
            }
            case WARNING -> {
                bg = AppTheme.WARNING_BG;
                border = AppTheme.WARNING_BORDER;
                fg = AppTheme.WARNING_TEXT;
                iconKind = AppIcons.Kind.ALERT_TRIANGLE;
            }
            case INFO -> {
                bg = AppTheme.LIGHT_BLUE_BG;
                border = AppTheme.LIGHT_BLUE_BORDER;
                fg = AppTheme.NAVY_PRIMARY;
                iconKind = AppIcons.Kind.INFO_CIRCLE;
            }
            case ERROR -> {
                bg = AppTheme.DANGER_BG;
                border = AppTheme.DANGER_BORDER;
                fg = AppTheme.DANGER_TEXT;
                iconKind = AppIcons.Kind.ERROR_CIRCLE;
            }
            default -> throw new IllegalStateException("Unexpected level: " + level);
        }

        setBackground(bg);
        setBorderColor(border);
        iconLabel.setIcon(AppIcons.of(iconKind, 16, fg));
        messageLabel.setForeground(fg);
        String safe = message == null ? "" : message.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
        messageLabel.setText("<html><body style='width:" + maxWidthPx + "px'>" + safe + "</body></html>");
        setVisible(true);
        revalidate();
        repaint();
    }

    public void clear() {
        setVisible(false);
    }
}
