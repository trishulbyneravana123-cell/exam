package com.onlineexam.ui.components;

import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Icon;
import javax.swing.JButton;
import javax.swing.border.EmptyBorder;
import java.awt.Color;
import java.awt.Cursor;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;

/**
 * Styled modern rounded button supporting semantic color variants and crisp vector icons.
 */
public class RoundedButton extends JButton {

    public enum Variant {
        PRIMARY,
        ACCENT,
        OUTLINE,
        SOFT_BLUE,
        DANGER,
        SUCCESS
    }

    private Variant variant;
    private boolean hovered = false;
    private final int radius = 10;

    public RoundedButton(String text) {
        this(text, null, Variant.PRIMARY);
    }

    public RoundedButton(String text, Variant variant) {
        this(text, null, variant);
    }

    public RoundedButton(String text, Icon icon, Variant variant) {
        super(text, icon);
        this.variant = variant;
        setFont(AppTheme.FONT_BODY_BOLD);
        setIconTextGap(8);
        setFocusPainted(false);
        setBorderPainted(false);
        setContentAreaFilled(false);
        setOpaque(false);
        setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        setBorder(new EmptyBorder(9, 16, 9, 16));
        applyForeground();

        addMouseListener(new MouseAdapter() {
            @Override
            public void mouseEntered(MouseEvent e) {
                if (isEnabled()) {
                    hovered = true;
                    repaint();
                }
            }

            @Override
            public void mouseExited(MouseEvent e) {
                hovered = false;
                repaint();
            }
        });
    }

    public void setVariant(Variant variant) {
        this.variant = variant;
        applyForeground();
        repaint();
    }

    private void applyForeground() {
        switch (variant) {
            case PRIMARY, ACCENT, DANGER, SUCCESS -> setForeground(Color.WHITE);
            case OUTLINE, SOFT_BLUE -> setForeground(AppTheme.NAVY_PRIMARY);
        }
    }

    @Override
    protected void paintComponent(Graphics g) {
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);

        Color fill;
        Color border = null;

        if (!isEnabled()) {
            fill = new Color(226, 232, 240);
            setForeground(new Color(100, 116, 139));
        } else {
            applyForeground();
            switch (variant) {
                case PRIMARY -> fill = hovered ? AppTheme.NAVY_HOVER : AppTheme.NAVY_PRIMARY;
                case ACCENT -> fill = hovered ? new Color(29, 78, 216) : AppTheme.BLUE_ACCENT;
                case SOFT_BLUE -> {
                    fill = hovered ? new Color(219, 234, 254) : AppTheme.LIGHT_BLUE_BG;
                    border = AppTheme.LIGHT_BLUE_BORDER;
                }
                case OUTLINE -> {
                    fill = hovered ? AppTheme.LIGHT_BLUE_BG : Color.WHITE;
                    border = hovered ? AppTheme.BLUE_SKY : AppTheme.BORDER_STRONG;
                }
                case DANGER -> fill = hovered ? new Color(185, 28, 28) : new Color(220, 38, 38);
                case SUCCESS -> fill = hovered ? new Color(21, 128, 61) : new Color(22, 163, 74);
                default -> fill = AppTheme.NAVY_PRIMARY;
            }
        }

        g2.setColor(fill);
        g2.fillRoundRect(0, 0, getWidth() - 1, getHeight() - 1, radius, radius);

        if (border != null) {
            g2.setColor(border);
            g2.drawRoundRect(0, 0, getWidth() - 1, getHeight() - 1, radius, radius);
        }
        g2.dispose();
        super.paintComponent(g);
    }
}
