package com.onlineexam.ui.student;

import com.onlineexam.model.ArenaScore;
import com.onlineexam.model.User;
import com.onlineexam.service.MindArenaService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JComboBox;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTextField;
import javax.swing.SwingConstants;
import javax.swing.border.EmptyBorder;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.util.List;
import java.util.Map;

/**
 * Student Mind Arena panel featuring interactive Mini Sudoku (4x4 / 6x6), XP, streaks, history, and leaderboard.
 */
public class MindArenaPanel extends JPanel {
    private static final Color ARENA_NAVY = new Color(9, 20, 43);
    private static final Color ARENA_PURPLE = new Color(124, 58, 237);
    private static final Color ARENA_BLUE = new Color(56, 189, 248);

    private final User student;
    private final MindArenaService arenaService;

    private final JLabel xpValueLabel = new JLabel("0");
    private final JLabel playedValueLabel = new JLabel("0");
    private final JLabel bestValueLabel = new JLabel("0");
    private final JLabel streakValueLabel = new JLabel("0 days");

    private final JPanel boardContainer = new JPanel(new BorderLayout());
    private final JComboBox<String> sizeBox = new JComboBox<>(new String[]{"4x4 Sudoku", "6x6 Sudoku"});
    private final JComboBox<String> diffBox = new JComboBox<>(new String[]{"EASY", "MEDIUM", "HARD"});
    private final JLabel puzzleStatusLabel = new JLabel("Generate or solve a Mini Sudoku puzzle below.");

    private final DefaultTableModel historyModel = new DefaultTableModel(
            new String[]{"Game", "Diff", "Score", "XP", "Status", "Time"}, 0) {
        @Override public boolean isCellEditable(int row, int column) { return false; }
    };
    private final DefaultTableModel leaderboardModel = new DefaultTableModel(
            new String[]{"Rank", "Student", "USN", "Total XP", "Streak", "Top Score"}, 0) {
        @Override public boolean isCellEditable(int row, int column) { return false; }
    };

    private MindArenaService.SudokuPuzzle activePuzzle;
    private JTextField[][] sudokuCells;
    private long puzzleStartMs;

    public MindArenaPanel(User student, MindArenaService arenaService) {
        this.student = student;
        this.arenaService = arenaService;
        setLayout(new BorderLayout(0, 16));
        setBackground(AppTheme.BG_CANVAS);
        setBorder(new EmptyBorder(22, 26, 22, 26));

        // Hero Banner
        RoundedPanel banner = new RoundedPanel(14, ARENA_NAVY, ARENA_PURPLE);
        banner.setLayout(new BorderLayout(16, 0));
        banner.setBorder(new EmptyBorder(18, 22, 18, 22));
        JPanel bannerTxt = new JPanel();
        bannerTxt.setOpaque(false);
        bannerTxt.setLayout(new BoxLayout(bannerTxt, BoxLayout.Y_AXIS));
        JLabel title = new JLabel("MIND ARENA — BRAIN TRAINING ZONE");
        title.setFont(AppTheme.FONT_H2);
        title.setForeground(ARENA_BLUE);
        JLabel sub = new JLabel("Train Your Brain. Challenge Your Limits. Full 10-game Arcade also live on the Web Portal.");
        sub.setFont(AppTheme.FONT_SMALL);
        sub.setForeground(Color.WHITE);
        bannerTxt.add(title);
        bannerTxt.add(Box.createVerticalStrut(4));
        bannerTxt.add(sub);
        banner.add(bannerTxt, BorderLayout.CENTER);

        // KPI Row
        JPanel kpiRow = new JPanel(new GridLayout(1, 4, 14, 0));
        kpiRow.setOpaque(false);
        kpiRow.add(makeStatBox("Total Brain XP", xpValueLabel));
        kpiRow.add(makeStatBox("Games Played", playedValueLabel));
        kpiRow.add(makeStatBox("Highest Score", bestValueLabel));
        kpiRow.add(makeStatBox("Daily Streak", streakValueLabel));

        JPanel topStack = new JPanel(new BorderLayout(0, 14));
        topStack.setOpaque(false);
        topStack.add(banner, BorderLayout.NORTH);
        topStack.add(kpiRow, BorderLayout.CENTER);
        add(topStack, BorderLayout.NORTH);

        // Main Split: Left Mini Sudoku trainer, Right History + Leaderboard
        JPanel split = new JPanel(new GridLayout(1, 2, 16, 0));
        split.setOpaque(false);

        RoundedPanel gameCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        gameCard.setLayout(new BorderLayout(0, 12));
        gameCard.setBorder(new EmptyBorder(18, 20, 18, 20));

        JPanel controls = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 4));
        controls.setOpaque(false);
        controls.add(sizeBox);
        controls.add(diffBox);
        RoundedButton newBtn = new RoundedButton("New Puzzle", AppIcons.of(AppIcons.Kind.REFRESH, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        newBtn.addActionListener(e -> loadNewSudoku());
        RoundedButton hintBtn = new RoundedButton("Hint", RoundedButton.Variant.SOFT_BLUE);
        hintBtn.addActionListener(e -> giveHint());
        RoundedButton submitBtn = new RoundedButton("Check & Submit", AppIcons.of(AppIcons.Kind.CHECK_CIRCLE, 14, Color.WHITE), RoundedButton.Variant.SUCCESS);
        submitBtn.addActionListener(e -> submitSudoku());
        controls.add(newBtn);
        controls.add(hintBtn);
        controls.add(submitBtn);

        puzzleStatusLabel.setFont(AppTheme.FONT_SMALL_BOLD);
        puzzleStatusLabel.setForeground(AppTheme.NAVY_PRIMARY);
        boardContainer.setOpaque(false);

        gameCard.add(controls, BorderLayout.NORTH);
        gameCard.add(boardContainer, BorderLayout.CENTER);
        gameCard.add(puzzleStatusLabel, BorderLayout.SOUTH);

        JPanel rightStack = new JPanel(new GridLayout(2, 1, 0, 14));
        rightStack.setOpaque(false);
        rightStack.add(makeTableCard("Recent Brain History", new ModernTable(historyModel)));
        rightStack.add(makeTableCard("Student Brain Leaderboard", new ModernTable(leaderboardModel)));

        split.add(gameCard);
        split.add(rightStack);
        add(split, BorderLayout.CENTER);

        loadNewSudoku();
        refreshData();
    }

    private RoundedPanel makeStatBox(String label, JLabel valueLbl) {
        RoundedPanel p = new RoundedPanel(12, Color.WHITE, AppTheme.BORDER_SUBTLE);
        p.setLayout(new BorderLayout(0, 4));
        p.setBorder(new EmptyBorder(12, 16, 12, 16));
        JLabel l = new JLabel(label);
        l.setFont(AppTheme.FONT_SMALL_BOLD);
        l.setForeground(AppTheme.TEXT_SECONDARY);
        valueLbl.setFont(AppTheme.FONT_H2);
        valueLbl.setForeground(AppTheme.NAVY_DARK);
        p.add(l, BorderLayout.NORTH);
        p.add(valueLbl, BorderLayout.CENTER);
        return p;
    }

    private RoundedPanel makeTableCard(String titleText, ModernTable table) {
        RoundedPanel card = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        card.setLayout(new BorderLayout(0, 8));
        card.setBorder(new EmptyBorder(14, 16, 14, 16));
        JLabel t = new JLabel(titleText);
        t.setFont(AppTheme.FONT_H3);
        t.setForeground(AppTheme.NAVY_DARK);
        card.add(t, BorderLayout.NORTH);
        JScrollPane sp = new JScrollPane(table);
        sp.setBorder(null);
        card.add(sp, BorderLayout.CENTER);
        return card;
    }

    private void loadNewSudoku() {
        int size = sizeBox.getSelectedIndex() == 1 ? 6 : 4;
        String diff = String.valueOf(diffBox.getSelectedItem());
        activePuzzle = arenaService.generateSudoku(size, diff, System.nanoTime());
        puzzleStartMs = System.currentTimeMillis();

        boardContainer.removeAll();
        JPanel grid = new JPanel(new GridLayout(size, size, 6, 6));
        grid.setOpaque(false);
        sudokuCells = new JTextField[size][size];
        int[][] clues = activePuzzle.puzzle();

        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) {
                JTextField tf = new JTextField();
                tf.setHorizontalAlignment(SwingConstants.CENTER);
                tf.setFont(AppTheme.FONT_H2);
                tf.setPreferredSize(new Dimension(48, 48));
                if (clues[r][c] > 0) {
                    tf.setText(String.valueOf(clues[r][c]));
                    tf.setEditable(false);
                    tf.setBackground(AppTheme.LIGHT_BLUE_BG);
                    tf.setForeground(AppTheme.NAVY_DARK);
                } else {
                    tf.setBackground(Color.WHITE);
                    tf.setForeground(ARENA_PURPLE);
                }
                sudokuCells[r][c] = tf;
                grid.add(tf);
            }
        }
        JPanel wrap = new JPanel(new FlowLayout(FlowLayout.CENTER));
        wrap.setOpaque(false);
        wrap.add(grid);
        boardContainer.add(wrap, BorderLayout.CENTER);
        boardContainer.revalidate();
        boardContainer.repaint();
        puzzleStatusLabel.setText(size + "x" + size + " (" + diff + ") ready • " + activePuzzle.blankCount() + " cells to solve.");
    }

    private void giveHint() {
        if (activePuzzle == null || sudokuCells == null) return;
        int size = activePuzzle.gridSize();
        int[][] sol = activePuzzle.solution();
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) {
                if (sudokuCells[r][c].isEditable() && sudokuCells[r][c].getText().trim().isEmpty()) {
                    sudokuCells[r][c].setText(String.valueOf(sol[r][c]));
                    puzzleStatusLabel.setText("Hint applied at row " + (r + 1) + ", col " + (c + 1) + ".");
                    return;
                }
            }
        }
    }

    private void submitSudoku() {
        if (activePuzzle == null) return;
        int size = activePuzzle.gridSize();
        int[][] board = new int[size][size];
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) {
                String txt = sudokuCells[r][c].getText().trim();
                try {
                    board[r][c] = txt.isEmpty() ? 0 : Integer.parseInt(txt);
                } catch (NumberFormatException ex) {
                    board[r][c] = 0;
                }
            }
        }
        boolean valid = arenaService.validateCompletedSudoku(board, activePuzzle.puzzle());
        if (!valid) {
            UiUtils.showError(this, "Solution has missing or conflicting numbers. Keep going!");
            return;
        }
        int elapsedSec = (int) Math.max(1, (System.currentTimeMillis() - puzzleStartMs) / 1000L);
        String diff = String.valueOf(diffBox.getSelectedItem());
        try {
            ArenaScore saved = arenaService.recordValidatedAttempt(
                    student, "sudoku", diff, false, true,
                    activePuzzle.blankCount(), activePuzzle.blankCount(), 0, elapsedSec);
            UiUtils.showInfo(this, "Puzzle Solved!",
                    "Valid " + size + "x" + size + " Sudoku!\nScore: " + saved.getScore() + " | XP Earned: +" + saved.getXpEarned());
            refreshData();
            loadNewSudoku();
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to save score: " + ex.getMessage());
        }
    }

    public void refreshData() {
        try {
            Map<String, Integer> stats = arenaService.getStudentSummary(student.getId());
            xpValueLabel.setText(String.valueOf(stats.getOrDefault("totalXp", 0)));
            playedValueLabel.setText(String.valueOf(stats.getOrDefault("gamesPlayed", 0)));
            bestValueLabel.setText(String.valueOf(stats.getOrDefault("highestScore", 0)));
            streakValueLabel.setText(stats.getOrDefault("currentStreak", 0) + " days");

            historyModel.setRowCount(0);
            List<ArenaScore> history = arenaService.getRecentHistory(student.getId());
            for (ArenaScore h : history) {
                historyModel.addRow(new Object[]{
                        h.getGameId(), h.getDifficulty(), h.getScore(), "+" + h.getXpEarned(),
                        h.isCompleted() ? "COMPLETED" : "PRACTICE", h.getTimeTakenSeconds() + "s"
                });
            }

            leaderboardModel.setRowCount(0);
            List<Map<String, Object>> lb = arenaService.getLeaderboard();
            int rank = 1;
            for (Map<String, Object> row : lb) {
                leaderboardModel.addRow(new Object[]{
                        "#" + rank++,
                        row.get("fullName"),
                        row.get("usn") == null ? "—" : row.get("usn"),
                        row.get("totalXp"),
                        row.get("currentStreak") + "d",
                        row.get("highestScore")
                });
            }
        } catch (Exception ex) {
            puzzleStatusLabel.setText("Unable to load Mind Arena records: " + ex.getMessage());
        }
    }
}
