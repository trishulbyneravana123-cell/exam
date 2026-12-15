package com.onlineexam.ui.admin;

import com.onlineexam.service.MindArenaService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.border.EmptyBorder;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.util.List;
import java.util.Map;

/**
 * Administrator Mind Arena engagement & leaderboard analytics view.
 */
public class AdminArenaPanel extends JPanel {
    private final MindArenaService arenaService;
    private final JLabel totalPlaysLabel = new JLabel("0");
    private final JLabel activePlayersLabel = new JLabel("0");
    private final JLabel completedLabel = new JLabel("0");
    private final JLabel avgScoreLabel = new JLabel("0");

    private final DefaultTableModel leaderboardModel = new DefaultTableModel(
            new String[]{"Rank", "Student", "USN", "Total XP", "Streak", "Games Played", "Top Score"}, 0) {
        @Override public boolean isCellEditable(int row, int column) { return false; }
    };

    public AdminArenaPanel(MindArenaService arenaService) {
        this.arenaService = arenaService;
        setLayout(new BorderLayout(0, 16));
        setBackground(AppTheme.BG_CANVAS);
        setBorder(new EmptyBorder(22, 26, 22, 26));

        JPanel kpiGrid = new JPanel(new GridLayout(1, 4, 14, 0));
        kpiGrid.setOpaque(false);
        kpiGrid.add(makeKpi("Total Arena Plays", totalPlaysLabel));
        kpiGrid.add(makeKpi("Engaged Students", activePlayersLabel));
        kpiGrid.add(makeKpi("Completed Games", completedLabel));
        kpiGrid.add(makeKpi("Average Score", avgScoreLabel));
        add(kpiGrid, BorderLayout.NORTH);

        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout(0, 12));
        tableCard.setBorder(new EmptyBorder(18, 20, 18, 20));

        JPanel header = new JPanel(new BorderLayout());
        header.setOpaque(false);
        JLabel title = new JLabel("Student Mind Arena Leaderboard & Engagement");
        title.setFont(AppTheme.FONT_H2);
        title.setForeground(AppTheme.NAVY_DARK);
        JPanel actions = new JPanel(new FlowLayout(FlowLayout.RIGHT));
        actions.setOpaque(false);
        RoundedButton refBtn = new RoundedButton("Refresh", AppIcons.of(AppIcons.Kind.REFRESH, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        refBtn.addActionListener(e -> refreshData());
        actions.add(refBtn);
        header.add(title, BorderLayout.WEST);
        header.add(actions, BorderLayout.EAST);

        tableCard.add(header, BorderLayout.NORTH);
        JScrollPane sp = new JScrollPane(new ModernTable(leaderboardModel));
        sp.setBorder(null);
        tableCard.add(sp, BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    private RoundedPanel makeKpi(String title, JLabel valLabel) {
        RoundedPanel card = new RoundedPanel(12, Color.WHITE, AppTheme.BORDER_SUBTLE);
        card.setLayout(new BorderLayout(0, 4));
        card.setBorder(new EmptyBorder(14, 16, 14, 16));
        JLabel t = new JLabel(title);
        t.setFont(AppTheme.FONT_SMALL_BOLD);
        t.setForeground(AppTheme.TEXT_SECONDARY);
        valLabel.setFont(AppTheme.FONT_H2);
        valLabel.setForeground(AppTheme.NAVY_DARK);
        card.add(t, BorderLayout.NORTH);
        card.add(valLabel, BorderLayout.CENTER);
        return card;
    }

    public void refreshData() {
        try {
            Map<String, Object> summary = arenaService.getAdminSummary();
            totalPlaysLabel.setText(String.valueOf(summary.getOrDefault("totalPlays", 0)));
            activePlayersLabel.setText(String.valueOf(summary.getOrDefault("activePlayers", 0)));
            completedLabel.setText(String.valueOf(summary.getOrDefault("completedPlays", 0)));
            avgScoreLabel.setText(String.valueOf(summary.getOrDefault("averageScore", 0)));

            leaderboardModel.setRowCount(0);
            List<Map<String, Object>> lb = arenaService.getLeaderboard();
            int rank = 1;
            for (Map<String, Object> r : lb) {
                leaderboardModel.addRow(new Object[]{
                        "#" + rank++,
                        r.get("fullName"),
                        r.get("usn") == null ? "—" : r.get("usn"),
                        r.get("totalXp"),
                        r.get("currentStreak") + "d",
                        r.get("gamesPlayed"),
                        r.get("highestScore")
                });
            }
        } catch (Exception ignored) {
            // Keep UI stable if database is temporarily empty
        }
    }
}
