package com.onlineexam.ui.components;

import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JPanel;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.LayoutManager;
import java.awt.RenderingHints;

/**
 * Clean anti-aliased rounded container panel used for cards and elevated sections.
 */
public class RoundedPanel extends JPanel {
    private int cornerRadius;
    private Color borderColor;
    private int borderThickness;

    public RoundedPanel() {
        this(14, AppTheme.CARD_BG, AppTheme.BORDER_SUBTLE);
    }

    public RoundedPanel(LayoutManager layout) {
        this(14, AppTheme.CARD_BG, AppTheme.BORDER_SUBTLE);
        setLayout(layout);
    }

    public RoundedPanel(int cornerRadius, Color backgroundColor, Color borderColor) {
        this.cornerRadius = cornerRadius;
        this.borderColor = borderColor;
        this.borderThickness = 1;
        setOpaque(false);
        setBackground(backgroundColor);
    }

    public void setBorderColor(Color borderColor) {
        this.borderColor = borderColor;
        repaint();
    }

    public void setBorderThickness(int borderThickness) {
        this.borderThickness = borderThickness;
        repaint();
    }

    @Override
    protected void paintComponent(Graphics g) {
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);

        int width = getWidth();
        int height = getHeight();

        g2.setColor(getBackground());
        g2.fillRoundRect(0, 0, width - 1, height - 1, cornerRadius, cornerRadius);

        if (borderColor != null && borderThickness > 0) {
            g2.setColor(borderColor);
            g2.setStroke(new BasicStroke(borderThickness));
            g2.drawRoundRect(0, 0, width - 1, height - 1, cornerRadius, cornerRadius);
        }
        g2.dispose();
        super.paintComponent(g);
    }
}
