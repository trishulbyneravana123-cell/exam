package com.onlineexam.ui.admin;

import com.onlineexam.model.ExamResult;
import com.onlineexam.model.User;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.StatCard;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.shared.ResultDetailDialog;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JDialog;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.awt.Window;
import java.util.List;

/**
 * Modal dialog displaying a student's profile details, summary metrics, and exam attempt history.
 */
public class StudentDetailsDialog extends JDialog {
    private final ResultService resultService;
    private final List<ExamResult> studentResults;
    private final ModernTable historyTable;

    public StudentDetailsDialog(Window owner, User user, ResultService resultService) {
        super(owner, "Student Details — " + user.getFullName(), ModalityType.APPLICATION_MODAL);
        this.resultService = resultService;

        setSize(860, 620);
        setMinimumSize(new Dimension(740, 520));
        setLocationRelativeTo(owner);
        setLayout(new BorderLayout());
        getContentPane().setBackground(AppTheme.BG_CANVAS);

        List<ExamResult> loadedResults;
        try {
            loadedResults = resultService.getResultsForStudent(user.getId());
        } catch (Exception ex) {
            loadedResults = List.of();
            UiUtils.showError(this, "Could not load student history: " + ex.getMessage());
        }
        this.studentResults = loadedResults;

        // Top Profile Banner
        RoundedPanel profileBanner = new RoundedPanel(14, AppTheme.NAVY_DARK, AppTheme.NAVY_PRIMARY);
        profileBanner.setLayout(new BorderLayout(16, 0));
        profileBanner.setBorder(new EmptyBorder(18, 22, 18, 22));

        JPanel leftMeta = new JPanel();
        leftMeta.setOpaque(false);
        leftMeta.setLayout(new BoxLayout(leftMeta, BoxLayout.Y_AXIS));

        JLabel nameLbl = new JLabel(user.getFullName());
        nameLbl.setFont(AppTheme.FONT_H1);
        nameLbl.setForeground(Color.WHITE);

        String usnText = (user.getUsn() != null && !user.getUsn().isBlank()) ? user.getUsn() : "N/A";
        JLabel infoLbl = new JLabel(String.format("USN: %s   •   Username: %s   •   Email: %s   •   Joined: %s",
                usnText, user.getUsername(), user.getEmail(), UiUtils.formatDateTime(user.getCreatedAt())));
        infoLbl.setFont(AppTheme.FONT_BODY);
        infoLbl.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);

        leftMeta.add(nameLbl);
        leftMeta.add(Box.createVerticalStrut(4));
        leftMeta.add(infoLbl);

        JPanel rightBadges = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        rightBadges.setOpaque(false);
        JLabel rolePill = createPill(" " + user.getRole().name() + " ", AppTheme.LIGHT_BLUE_BG, AppTheme.NAVY_PRIMARY);
        JLabel statusPill = createPill(
                user.isActive() ? " ACTIVE " : " DISABLED ",
                user.isActive() ? AppTheme.SUCCESS_BG : AppTheme.DANGER_BG,
                user.isActive() ? AppTheme.SUCCESS_TEXT : AppTheme.DANGER_TEXT);
        rightBadges.add(rolePill);
        rightBadges.add(statusPill);

        profileBanner.add(leftMeta, BorderLayout.CENTER);
        profileBanner.add(rightBadges, BorderLayout.EAST);

        // Compute summary KPIs
        int totalAttempts = studentResults.size();
        long passedCount = studentResults.stream().filter(ExamResult::isPassed).count();
        double avgPct = studentResults.stream().mapToDouble(ExamResult::getPercentage).average().orElse(0.0);
        double bestPct = studentResults.stream().mapToDouble(ExamResult::getPercentage).max().orElse(0.0);

        JPanel kpiGrid = new JPanel(new GridLayout(1, 4, 12, 0));
        kpiGrid.setOpaque(false);
        kpiGrid.add(new StatCard("Total Attempts", String.valueOf(totalAttempts), "Exams submitted",
                AppTheme.NAVY_PRIMARY, AppIcons.Kind.EXAMS));
        kpiGrid.add(new StatCard("Exams Passed", String.valueOf(passedCount), "Successful results",
                new Color(22, 163, 74), AppIcons.Kind.CHECK_CIRCLE));
        kpiGrid.add(new StatCard("Average Score", String.format("%.1f%%", avgPct), "Overall mean",
                AppTheme.BLUE_ACCENT, AppIcons.Kind.RESULTS));
        kpiGrid.add(new StatCard("Best Score", String.format("%.1f%%", bestPct), "Highest attempt",
                new Color(14, 116, 144), AppIcons.Kind.BRAND_SHIELD));

        JPanel topWrapper = new JPanel(new BorderLayout(0, 14));
        topWrapper.setOpaque(false);
        topWrapper.setBorder(new EmptyBorder(16, 20, 10, 20));
        topWrapper.add(profileBanner, BorderLayout.NORTH);
        topWrapper.add(kpiGrid, BorderLayout.CENTER);
        add(topWrapper, BorderLayout.NORTH);

        // Center Attempt History Table
        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout(0, 10));
        tableCard.setBorder(new EmptyBorder(16, 18, 16, 18));

        JLabel tableTitle = new JLabel("Examination Attempt History");
        tableTitle.setFont(AppTheme.FONT_H3);
        tableTitle.setForeground(AppTheme.NAVY_DARK);

        String[] cols = {"Attempt ID", "Exam Title", "Subject", "Score", "Percentage", "Status", "Time", "Submitted At"};
        DefaultTableModel model = new DefaultTableModel(cols, 0) {
            @Override public boolean isCellEditable(int row, int column) { return false; }
        };
        for (ExamResult r : studentResults) {
            model.addRow(new Object[]{
                    r.getId(),
                    r.getExamTitle(),
                    r.getSubject(),
                    r.getScore() + " / " + r.getTotalMarks(),
                    String.format("%.1f%%", r.getPercentage()),
                    r.isPassed() ? "PASSED" : "FAILED",
                    r.getFormattedTimeTaken(),
                    UiUtils.formatDateTime(r.getSubmittedAt())
            });
        }
        historyTable = new ModernTable(model);
        historyTable.getColumnModel().getColumn(5).setCellRenderer(new ModernTable.StatusBadgeRenderer());

        tableCard.add(tableTitle, BorderLayout.NORTH);
        tableCard.add(ModernTable.wrapInScrollPane(historyTable), BorderLayout.CENTER);

        JPanel centerPadding = new JPanel(new BorderLayout());
        centerPadding.setOpaque(false);
        centerPadding.setBorder(new EmptyBorder(4, 20, 12, 20));
        centerPadding.add(tableCard, BorderLayout.CENTER);
        add(centerPadding, BorderLayout.CENTER);

        JPanel footer = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 12));
        footer.setBackground(Color.WHITE);
        RoundedButton breakdownBtn = new RoundedButton(
                "View Answer Breakdown", AppIcons.of(AppIcons.Kind.EYE, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        breakdownBtn.addActionListener(e -> onOpenBreakdown());
        RoundedButton closeBtn = new RoundedButton("Close", RoundedButton.Variant.PRIMARY);
        closeBtn.addActionListener(e -> dispose());
        footer.add(breakdownBtn);
        footer.add(closeBtn);
        add(footer, BorderLayout.SOUTH);
    }

    private JLabel createPill(String text, Color bg, Color fg) {
        JLabel lbl = new JLabel(text);
        lbl.setFont(AppTheme.FONT_SMALL_BOLD);
        lbl.setOpaque(true);
        lbl.setBackground(bg);
        lbl.setForeground(fg);
        lbl.setBorder(new EmptyBorder(5, 10, 5, 10));
        return lbl;
    }

    private void onOpenBreakdown() {
        int row = historyTable.getSelectedRow();
        if (row < 0 || row >= studentResults.size()) {
            UiUtils.showError(this, "Please select an exam attempt first.");
            return;
        }
        new ResultDetailDialog(this, studentResults.get(row), resultService).setVisible(true);
    }
}
