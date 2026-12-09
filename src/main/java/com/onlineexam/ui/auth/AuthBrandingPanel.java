package com.onlineexam.ui.auth;

import com.onlineexam.ui.components.RoundedPanel;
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
import java.awt.GradientPaint;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;

/**
 * Navy gradient left branding panel shared between Login and Registration screens.
 */
public class AuthBrandingPanel extends JPanel {

    public AuthBrandingPanel(String headline, String subtitle) {
        setPreferredSize(new Dimension(390, 0));
        setLayout(new BoxLayout(this, BoxLayout.Y_AXIS));
        setBorder(new EmptyBorder(38, 34, 34, 34));
        setOpaque(false);

        JPanel brandHeader = new JPanel(new BorderLayout(12, 0));
        brandHeader.setOpaque(false);
        brandHeader.setAlignmentX(LEFT_ALIGNMENT);
        brandHeader.setMaximumSize(new Dimension(320, 44));

        RoundedPanel shieldBadge = new RoundedPanel(12, new Color(25, 62, 122), new Color(96, 165, 250, 140));
        shieldBadge.setPreferredSize(new Dimension(42, 42));
        shieldBadge.setLayout(new BorderLayout());
        shieldBadge.add(new JLabel(AppIcons.of(AppIcons.Kind.BRAND_SHIELD, 22, AppTheme.BLUE_SKY), JLabel.CENTER),
                BorderLayout.CENTER);

        JLabel brandTag = new JLabel("ONLINE EXAMINATION SUITE");
        brandTag.setFont(AppTheme.FONT_SMALL_BOLD);
        brandTag.setForeground(AppTheme.BLUE_SKY);

        brandHeader.add(shieldBadge, BorderLayout.WEST);
        brandHeader.add(brandTag, BorderLayout.CENTER);

        JLabel title = new JLabel("<html>" + headline + "</html>");
        title.setFont(AppTheme.FONT_HERO);
        title.setForeground(Color.WHITE);
        title.setAlignmentX(LEFT_ALIGNMENT);

        JLabel sub = new JLabel("<html><body style='width:295px'>" + subtitle + "</body></html>");
        sub.setFont(AppTheme.FONT_BODY);
        sub.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);
        sub.setAlignmentX(LEFT_ALIGNMENT);

        add(brandHeader);
        add(Box.createVerticalStrut(22));
        add(title);
        add(Box.createVerticalStrut(10));
        add(sub);
        add(Box.createVerticalStrut(28));

        add(createFeatureCard(AppIcons.Kind.LOCK, "Role-Based Security",
                "Dedicated Administrator Console and Student Portal with PBKDF2 password hashing."));
        add(Box.createVerticalStrut(12));
        add(createFeatureCard(AppIcons.Kind.CLOCK, "Precision Exam Timer",
                "Live countdown clock, question navigator, review flags, and instant auto-submit."));
        add(Box.createVerticalStrut(12));
        add(createFeatureCard(AppIcons.Kind.RESULTS, "Instant Analytics & Review",
                "Automated grading, question-by-question explanations, and CSV reporting."));
        add(Box.createVerticalGlue());

        JLabel footer = new JLabel("Enterprise Desktop Edition  •  Java 17 & SQLite");
        footer.setFont(AppTheme.FONT_SMALL);
        footer.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);
        footer.setAlignmentX(LEFT_ALIGNMENT);
        add(footer);
    }

    private JPanel createFeatureCard(AppIcons.Kind iconKind, String title, String desc) {
        RoundedPanel card = new RoundedPanel(12, new Color(18, 43, 82), new Color(42, 80, 140));
        card.setLayout(new BorderLayout(12, 0));
        card.setBorder(new EmptyBorder(12, 14, 12, 14));
        card.setAlignmentX(LEFT_ALIGNMENT);
        card.setMaximumSize(new Dimension(330, 84));

        RoundedPanel iconBox = new RoundedPanel(9, new Color(29, 64, 120), null);
        iconBox.setPreferredSize(new Dimension(34, 34));
        iconBox.setLayout(new BorderLayout());
        iconBox.add(new JLabel(AppIcons.of(iconKind, 17, AppTheme.BLUE_SKY), JLabel.CENTER), BorderLayout.CENTER);

        JPanel iconWrap = new JPanel(new BorderLayout());
        iconWrap.setOpaque(false);
        iconWrap.add(iconBox, BorderLayout.NORTH);

        JPanel textCol = new JPanel();
        textCol.setOpaque(false);
        textCol.setLayout(new BoxLayout(textCol, BoxLayout.Y_AXIS));

        JLabel t = new JLabel(title);
        t.setFont(AppTheme.FONT_BODY_BOLD);
        t.setForeground(Color.WHITE);

        JLabel d = new JLabel("<html><body style='width:235px'>" + desc + "</body></html>");
        d.setFont(AppTheme.FONT_SMALL);
        d.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);

        textCol.add(t);
        textCol.add(Box.createVerticalStrut(3));
        textCol.add(d);

        card.add(iconWrap, BorderLayout.WEST);
        card.add(textCol, BorderLayout.CENTER);
        return card;
    }

    @Override
    protected void paintComponent(Graphics g) {
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        GradientPaint gp = new GradientPaint(0, 0, AppTheme.NAVY_DEEP, 0, getHeight(), AppTheme.NAVY_PRIMARY);
        g2.setPaint(gp);
        g2.fillRect(0, 0, getWidth(), getHeight());
        g2.dispose();
        super.paintComponent(g);
    }
}
