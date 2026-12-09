package com.onlineexam.ui.components;

import com.onlineexam.model.User;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.SwingConstants;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Cursor;
import java.awt.Dimension;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Navy Blue sidebar navigation panel with vector icons, active indicator, user avatar card, and logout control.
 */
public class SidebarNavPanel extends JPanel {
    private final JPanel navContainer;
    private final Map<String, NavItemButton> navButtons = new LinkedHashMap<>();
    private final Consumer<String> onNavigate;
    private final JLabel userNameLabel;
    private final JLabel initialsLabel;
    private String activeKey;

    public SidebarNavPanel(User user, String subtitle, Consumer<String> onNavigate, Runnable onLogout) {
        this.onNavigate = onNavigate;
        setBackground(AppTheme.NAVY_DEEP);
        setPreferredSize(new Dimension(252, 0));
        setLayout(new BorderLayout());

        // Top Brand Header with Shield Icon
        JPanel brandPanel = new JPanel();
        brandPanel.setOpaque(false);
        brandPanel.setLayout(new BoxLayout(brandPanel, BoxLayout.Y_AXIS));
        brandPanel.setBorder(new EmptyBorder(22, 20, 18, 20));

        JPanel brandRow = new JPanel(new BorderLayout(10, 0));
        brandRow.setOpaque(false);
        brandRow.setAlignmentX(LEFT_ALIGNMENT);

        RoundedPanel logoBadge = new RoundedPanel(10, AppTheme.NAVY_PRIMARY, new Color(59, 130, 246, 120));
        logoBadge.setPreferredSize(new Dimension(38, 38));
        logoBadge.setLayout(new BorderLayout());
        logoBadge.add(new JLabel(AppIcons.of(AppIcons.Kind.BRAND_SHIELD, 20, AppTheme.BLUE_SKY), JLabel.CENTER),
                BorderLayout.CENTER);

        JPanel brandText = new JPanel();
        brandText.setOpaque(false);
        brandText.setLayout(new BoxLayout(brandText, BoxLayout.Y_AXIS));
        JLabel titleLabel = new JLabel("Online Exam");
        titleLabel.setFont(AppTheme.FONT_H2);
        titleLabel.setForeground(Color.WHITE);
        JLabel subLabel = new JLabel(subtitle);
        subLabel.setFont(AppTheme.FONT_SMALL);
        subLabel.setForeground(AppTheme.BLUE_SKY);
        brandText.add(titleLabel);
        brandText.add(subLabel);

        brandRow.add(logoBadge, BorderLayout.WEST);
        brandRow.add(brandText, BorderLayout.CENTER);
        brandPanel.add(brandRow);

        JPanel topDivider = new JPanel();
        topDivider.setBackground(new Color(28, 52, 92));
        topDivider.setPreferredSize(new Dimension(0, 1));

        JPanel topWrapper = new JPanel(new BorderLayout());
        topWrapper.setOpaque(false);
        topWrapper.add(brandPanel, BorderLayout.CENTER);
        topWrapper.add(topDivider, BorderLayout.SOUTH);
        add(topWrapper, BorderLayout.NORTH);

        // Center Navigation List
        navContainer = new JPanel();
        navContainer.setOpaque(false);
        navContainer.setLayout(new BoxLayout(navContainer, BoxLayout.Y_AXIS));
        navContainer.setBorder(new EmptyBorder(18, 12, 18, 12));

        JLabel menuLbl = new JLabel("  NAVIGATION");
        menuLbl.setFont(AppTheme.FONT_SMALL_BOLD);
        menuLbl.setForeground(new Color(120, 145, 185));
        menuLbl.setAlignmentX(LEFT_ALIGNMENT);
        navContainer.add(menuLbl);
        navContainer.add(Box.createVerticalStrut(10));

        add(navContainer, BorderLayout.CENTER);

        // Bottom User Profile & Logout Card
        JPanel footerPanel = new JPanel(new BorderLayout(0, 12));
        footerPanel.setOpaque(false);
        footerPanel.setBorder(new EmptyBorder(14, 14, 18, 14));

        JPanel profileCard = new RoundedPanel(12, new Color(18, 40, 78), new Color(39, 73, 128));
        profileCard.setLayout(new BorderLayout(10, 0));
        profileCard.setBorder(new EmptyBorder(10, 12, 10, 12));

        JPanel avatar = new JPanel() {
            @Override
            protected void paintComponent(Graphics g) {
                Graphics2D g2 = (Graphics2D) g.create();
                g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                g2.setColor(AppTheme.BLUE_ACCENT);
                g2.fillOval(0, 0, getWidth(), getHeight());
                g2.dispose();
                super.paintComponent(g);
            }
        };
        avatar.setOpaque(false);
        avatar.setPreferredSize(new Dimension(36, 36));
        avatar.setLayout(new BorderLayout());
        initialsLabel = new JLabel(user.getInitials(), SwingConstants.CENTER);
        initialsLabel.setFont(AppTheme.FONT_SMALL_BOLD);
        initialsLabel.setForeground(Color.WHITE);
        avatar.add(initialsLabel, BorderLayout.CENTER);

        JPanel userMeta = new JPanel();
        userMeta.setOpaque(false);
        userMeta.setLayout(new BoxLayout(userMeta, BoxLayout.Y_AXIS));
        userNameLabel = new JLabel(user.getFullName());
        userNameLabel.setFont(AppTheme.FONT_BODY_BOLD);
        userNameLabel.setForeground(Color.WHITE);
        JLabel roleLbl = new JLabel(user.getRoleDisplayName());
        roleLbl.setFont(AppTheme.FONT_SMALL);
        roleLbl.setForeground(AppTheme.BLUE_SKY);
        userMeta.add(userNameLabel);
        userMeta.add(roleLbl);

        profileCard.add(avatar, BorderLayout.WEST);
        profileCard.add(userMeta, BorderLayout.CENTER);

        JButton logoutBtn = new JButton("Sign Out", AppIcons.of(AppIcons.Kind.LOGOUT, 15, new Color(248, 113, 113)));
        logoutBtn.setIconTextGap(8);
        logoutBtn.setFont(AppTheme.FONT_BODY_BOLD);
        logoutBtn.setForeground(new Color(252, 165, 165));
        logoutBtn.setBackground(new Color(24, 44, 80));
        logoutBtn.setFocusPainted(false);
        logoutBtn.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(new Color(52, 78, 124), 1),
                new EmptyBorder(9, 14, 9, 14)
        ));
        logoutBtn.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        logoutBtn.addActionListener(e -> onLogout.run());

        footerPanel.add(profileCard, BorderLayout.NORTH);
        footerPanel.add(logoutBtn, BorderLayout.SOUTH);
        add(footerPanel, BorderLayout.SOUTH);
    }

    public void addNavItem(String key, String label) {
        addNavItem(key, label, null);
    }

    public void addNavItem(String key, String label, AppIcons.Kind iconKind) {
        NavItemButton btn = new NavItemButton(key, label, iconKind);
        btn.addActionListener(e -> {
            setActiveItem(key);
            onNavigate.accept(key);
        });
        navButtons.put(key, btn);
        navContainer.add(btn);
        navContainer.add(Box.createVerticalStrut(5));
    }

    public void setActiveItem(String key) {
        this.activeKey = key;
        navButtons.forEach((k, btn) -> btn.setSelectedState(k.equals(activeKey)));
        repaint();
    }

    public void updateUserDisplay(User updated) {
        if (updated != null) {
            userNameLabel.setText(updated.getFullName());
            initialsLabel.setText(updated.getInitials());
            revalidate();
            repaint();
        }
    }

    private static class NavItemButton extends JButton {
        private final AppIcons.Kind iconKind;
        private boolean selected = false;
        private boolean hovered = false;

        NavItemButton(String key, String text, AppIcons.Kind iconKind) {
            super(text);
            this.iconKind = iconKind;
            setActionCommand(key);
            setHorizontalAlignment(SwingConstants.LEFT);
            setIconTextGap(11);
            setFont(AppTheme.FONT_BODY_BOLD);
            setForeground(AppTheme.TEXT_ON_NAVY);
            setOpaque(false);
            setContentAreaFilled(false);
            setBorderPainted(false);
            setFocusPainted(false);
            setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
            setBorder(new EmptyBorder(10, 16, 10, 14));
            setMaximumSize(new Dimension(Integer.MAX_VALUE, 44));
            setPreferredSize(new Dimension(226, 44));
            refreshIcon();

            addMouseListener(new MouseAdapter() {
                @Override
                public void mouseEntered(MouseEvent e) {
                    hovered = true;
                    repaint();
                }

                @Override
                public void mouseExited(MouseEvent e) {
                    hovered = false;
                    repaint();
                }
            });
        }

        void setSelectedState(boolean selected) {
            this.selected = selected;
            setForeground(selected ? Color.WHITE : AppTheme.TEXT_ON_NAVY);
            refreshIcon();
            repaint();
        }

        private void refreshIcon() {
            if (iconKind != null) {
                setIcon(AppIcons.of(iconKind, 16, selected ? AppTheme.BLUE_SKY : AppTheme.TEXT_ON_NAVY_MUTED));
            }
        }

        @Override
        protected void paintComponent(Graphics g) {
            Graphics2D g2 = (Graphics2D) g.create();
            g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            if (selected) {
                g2.setColor(AppTheme.NAVY_HOVER);
                g2.fillRoundRect(0, 0, getWidth(), getHeight(), 10, 10);
                g2.setColor(AppTheme.BLUE_SKY);
                g2.fillRoundRect(0, 8, 4, getHeight() - 16, 4, 4);
            } else if (hovered) {
                g2.setColor(new Color(21, 45, 86));
                g2.fillRoundRect(0, 0, getWidth(), getHeight(), 10, 10);
            }
            g2.dispose();
            super.paintComponent(g);
        }
    }
}
