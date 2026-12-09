package com.onlineexam.ui.components;

import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.JLabel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.ListSelectionModel;
import javax.swing.SwingConstants;
import javax.swing.table.DefaultTableCellRenderer;
import javax.swing.table.JTableHeader;
import javax.swing.table.TableModel;
import java.awt.Color;
import java.awt.Component;
import java.awt.Dimension;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.awt.event.MouseMotionAdapter;

/**
 * Modern styled JTable with hover highlighting, clean typography, generous row height,
 * and true pill-shaped status badge rendering.
 */
public class ModernTable extends JTable {
    private int hoveredRow = -1;

    public ModernTable(TableModel model) {
        super(model);
        setFont(AppTheme.FONT_BODY);
        setForeground(AppTheme.TEXT_PRIMARY);
        setBackground(Color.WHITE);
        setRowHeight(42);
        setShowVerticalLines(false);
        setShowHorizontalLines(true);
        setGridColor(AppTheme.BORDER_SUBTLE);
        setIntercellSpacing(new Dimension(0, 1));
        setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        setFillsViewportHeight(true);
        setSelectionBackground(AppTheme.LIGHT_BLUE_BG);
        setSelectionForeground(AppTheme.NAVY_DARK);

        addMouseMotionListener(new MouseMotionAdapter() {
            @Override
            public void mouseMoved(MouseEvent e) {
                int r = rowAtPoint(e.getPoint());
                if (r != hoveredRow) {
                    hoveredRow = r;
                    repaint();
                }
            }
        });
        addMouseListener(new MouseAdapter() {
            @Override
            public void mouseExited(MouseEvent e) {
                if (hoveredRow != -1) {
                    hoveredRow = -1;
                    repaint();
                }
            }
        });

        JTableHeader header = getTableHeader();
        header.setFont(AppTheme.FONT_SMALL_BOLD);
        header.setBackground(AppTheme.TABLE_HEADER_BG);
        header.setForeground(AppTheme.NAVY_PRIMARY);
        header.setPreferredSize(new Dimension(0, 42));
        header.setReorderingAllowed(false);
        header.setBorder(BorderFactory.createMatteBorder(0, 0, 1, 0, AppTheme.BORDER_SUBTLE));

        DefaultTableCellRenderer defaultRenderer = new DefaultTableCellRenderer() {
            @Override
            public Component getTableCellRendererComponent(JTable table, Object value, boolean isSelected,
                                                           boolean hasFocus, int row, int column) {
                super.getTableCellRendererComponent(table, value, isSelected, hasFocus, row, column);
                setBorder(BorderFactory.createEmptyBorder(0, 12, 0, 12));
                if (isSelected) {
                    setBackground(AppTheme.LIGHT_BLUE_BG);
                } else if (row == hoveredRow) {
                    setBackground(AppTheme.TABLE_HOVER_BG);
                } else {
                    setBackground(row % 2 == 0 ? Color.WHITE : new Color(250, 252, 255));
                }
                return this;
            }
        };
        setDefaultRenderer(Object.class, defaultRenderer);
    }

    public static JScrollPane wrapInScrollPane(ModernTable table) {
        JScrollPane scrollPane = new JScrollPane(table);
        scrollPane.setBorder(BorderFactory.createLineBorder(AppTheme.BORDER_SUBTLE, 1));
        scrollPane.getViewport().setBackground(Color.WHITE);
        return scrollPane;
    }

    /**
     * Renders status values (PUBLISHED, DRAFT, PASSED, FAILED, ACTIVE, DISABLED, ADMIN, STUDENT)
     * as centered rounded pills inside the table row.
     */
    public static class StatusBadgeRenderer extends DefaultTableCellRenderer {
        private Color pillBg = AppTheme.LIGHT_BLUE_BG;
        private Color pillFg = AppTheme.NAVY_PRIMARY;
        private Color rowBg = Color.WHITE;

        @Override
        public Component getTableCellRendererComponent(JTable table, Object value, boolean isSelected,
                                                       boolean hasFocus, int row, int column) {
            JLabel label = (JLabel) super.getTableCellRendererComponent(
                    table, value, isSelected, hasFocus, row, column);
            String text = value == null ? "" : value.toString();
            String upper = text.toUpperCase();

            label.setHorizontalAlignment(SwingConstants.CENTER);
            label.setFont(AppTheme.FONT_SMALL_BOLD);
            label.setOpaque(false);
            label.setBorder(BorderFactory.createEmptyBorder(4, 8, 4, 8));

            if (isSelected) {
                rowBg = AppTheme.LIGHT_BLUE_BG;
            } else if (table instanceof ModernTable mt && row == mt.hoveredRow) {
                rowBg = AppTheme.TABLE_HOVER_BG;
            } else {
                rowBg = row % 2 == 0 ? Color.WHITE : new Color(250, 252, 255);
            }

            if (upper.contains("PUBLISHED") || upper.contains("PASSED") || upper.contains("ACTIVE")) {
                pillBg = AppTheme.SUCCESS_BG;
                pillFg = AppTheme.SUCCESS_TEXT;
            } else if (upper.contains("FAILED") || upper.contains("DISABLED")) {
                pillBg = AppTheme.DANGER_BG;
                pillFg = AppTheme.DANGER_TEXT;
            } else if (upper.contains("DRAFT")) {
                pillBg = AppTheme.WARNING_BG;
                pillFg = AppTheme.WARNING_TEXT;
            } else if (upper.contains("ADMIN")) {
                pillBg = AppTheme.LIGHT_BLUE_BG;
                pillFg = AppTheme.NAVY_PRIMARY;
            } else {
                pillBg = new Color(241, 245, 249);
                pillFg = AppTheme.TEXT_SECONDARY;
            }
            label.setForeground(pillFg);
            return label;
        }

        @Override
        protected void paintComponent(Graphics g) {
            Graphics2D g2 = (Graphics2D) g.create();
            g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g2.setColor(rowBg);
            g2.fillRect(0, 0, getWidth(), getHeight());

            int padX = 8;
            int padY = 7;
            int w = Math.max(20, getWidth() - padX * 2);
            int h = Math.max(18, getHeight() - padY * 2);
            g2.setColor(pillBg);
            g2.fillRoundRect(padX, padY, w, h, 999, 999);
            g2.dispose();
            super.paintComponent(g);
        }
    }
}
