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
 * Dashboard KPI metric card with accent stripe, icon badge, prominent value, and subtitle.
 */
public class StatCard extends RoundedPanel {
    private final JLabel valueLabel;
    private final JLabel subtitleLabel;

    public StatCard(String title, String value, String subtitle, Color accentColor) {
        this(title, value, subtitle, accentColor, null);
    }

    public StatCard(String title, String value, String subtitle, Color accentColor, AppIcons.Kind iconKind) {
        super(14, AppTheme.CARD_BG, AppTheme.BORDER_SUBTLE);
        setLayout(new BorderLayout(0, 0));

        JPanel accentStripe = new JPanel();
        accentStripe.setBackground(accentColor);
        accentStripe.setPreferredSize(new Dimension(5, 0));
        add(accentStripe, BorderLayout.WEST);

        JPanel content = new JPanel(new BorderLayout(10, 4));
        content.setOpaque(false);
        content.setBorder(new EmptyBorder(16, 18, 16, 16));

        JPanel topRow = new JPanel(new BorderLayout(8, 0));
        topRow.setOpaque(false);

        JLabel titleLabel = new JLabel(title.toUpperCase());
        titleLabel.setFont(AppTheme.FONT_SMALL_BOLD);
        titleLabel.setForeground(AppTheme.TEXT_MUTED);
        topRow.add(titleLabel, BorderLayout.WEST);

        if (iconKind != null) {
            Color tint = new Color(accentColor.getRed(), accentColor.getGreen(), accentColor.getBlue(), 24);
            RoundedPanel badge = new RoundedPanel(10, tint, null);
            badge.setPreferredSize(new Dimension(34, 34));
            badge.setLayout(new BorderLayout());
            JLabel iconLbl = new JLabel(AppIcons.of(iconKind, 18, accentColor), JLabel.CENTER);
            badge.add(iconLbl, BorderLayout.CENTER);
            topRow.add(badge, BorderLayout.EAST);
        }

        JPanel metricStack = new JPanel();
        metricStack.setOpaque(false);
        metricStack.setLayout(new BoxLayout(metricStack, BoxLayout.Y_AXIS));

        valueLabel = new JLabel(value);
        valueLabel.setFont(AppTheme.FONT_KPI);
        valueLabel.setForeground(AppTheme.NAVY_DARK);

        subtitleLabel = new JLabel(subtitle);
        subtitleLabel.setFont(AppTheme.FONT_SMALL);
        subtitleLabel.setForeground(AppTheme.TEXT_SECONDARY);

        metricStack.add(valueLabel);
        metricStack.add(Box.createVerticalStrut(3));
        metricStack.add(subtitleLabel);

        content.add(topRow, BorderLayout.NORTH);
        content.add(metricStack, BorderLayout.CENTER);
        add(content, BorderLayout.CENTER);
    }

    public void setMetric(String value, String subtitle) {
        valueLabel.setText(value);
        subtitleLabel.setText(subtitle);
    }
}
