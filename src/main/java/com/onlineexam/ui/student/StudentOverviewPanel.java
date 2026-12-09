package com.onlineexam.ui.student;

import com.onlineexam.model.DashboardStats;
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
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.util.List;
import java.util.function.Consumer;

/**
 * Student Overview dashboard displaying personalized welcome banner, KPI cards,
 * quick navigation controls, and recent examination results.
 */
public class StudentOverviewPanel extends JPanel {
    private User student;
    private final ResultService resultService;
    private final JLabel welcomeTitleLabel;
    private final StatCard availableCard;
    private final StatCard completedCard;
    private final StatCard averageCard;
    private final StatCard passRateCard;
    private final DefaultTableModel recentModel;
    private final ModernTable recentTable;
    private List<ExamResult> recentResults = List.of();

    public StudentOverviewPanel(User student, ResultService resultService, Consumer<String> navigateCallback) {
        this.student = student;
        this.resultService = resultService;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 20));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        JPanel kpiGrid = new JPanel(new GridLayout(1, 4, 16, 16));
        kpiGrid.setOpaque(false);

        availableCard = new StatCard("Available Exams", "0", "Active assessments", AppTheme.NAVY_PRIMARY, AppIcons.Kind.EXAMS);
        completedCard = new StatCard("Completed Exams", "0", "Total submissions", AppTheme.BLUE_ACCENT, AppIcons.Kind.CHECK_CIRCLE);
        averageCard = new StatCard("Average Score", "0.0%", "Across all attempts", new Color(14, 116, 144), AppIcons.Kind.RESULTS);
        passRateCard = new StatCard("Pass Rate", "0%", "Success ratio", new Color(22, 163, 74), AppIcons.Kind.BRAND_SHIELD);

        kpiGrid.add(availableCard);
        kpiGrid.add(completedCard);
        kpiGrid.add(averageCard);
        kpiGrid.add(passRateCard);

        RoundedPanel ctaCard = new RoundedPanel(14, AppTheme.NAVY_DARK, AppTheme.NAVY_PRIMARY);
        ctaCard.setLayout(new BorderLayout(16, 0));
        ctaCard.setBorder(new EmptyBorder(18, 22, 18, 22));

        JPanel ctaText = new JPanel();
        ctaText.setOpaque(false);
        ctaText.setLayout(new BoxLayout(ctaText, BoxLayout.Y_AXIS));
        welcomeTitleLabel = new JLabel("Welcome back, " + student.getFullName() + "!");
        welcomeTitleLabel.setFont(AppTheme.FONT_H2);
        welcomeTitleLabel.setForeground(Color.WHITE);
        JLabel ctaSub = new JLabel("Browse available examinations, review previous results, or manage your profile.");
        ctaSub.setFont(AppTheme.FONT_BODY);
        ctaSub.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);
        ctaText.add(welcomeTitleLabel);
        ctaText.add(Box.createVerticalStrut(4));
        ctaText.add(ctaSub);

        JPanel ctaBtns = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        ctaBtns.setOpaque(false);
        RoundedButton browseBtn = new RoundedButton(
                "Available Exams", AppIcons.of(AppIcons.Kind.EXAMS, 14, Color.WHITE), RoundedButton.Variant.ACCENT);
        browseBtn.addActionListener(e -> navigateCallback.accept("exams"));
        RoundedButton myResultsBtn = new RoundedButton(
                "Previous Results", AppIcons.of(AppIcons.Kind.RESULTS, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        myResultsBtn.addActionListener(e -> navigateCallback.accept("results"));
        RoundedButton profileBtn = new RoundedButton(
                "My Profile", AppIcons.of(AppIcons.Kind.USER, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        profileBtn.addActionListener(e -> navigateCallback.accept("profile"));
        ctaBtns.add(browseBtn);
        ctaBtns.add(myResultsBtn);
        ctaBtns.add(profileBtn);

        ctaCard.add(ctaText, BorderLayout.CENTER);
        ctaCard.add(ctaBtns, BorderLayout.EAST);

        JPanel topWrapper = new JPanel(new BorderLayout(0, 16));
        topWrapper.setOpaque(false);
        topWrapper.add(kpiGrid, BorderLayout.NORTH);
        topWrapper.add(ctaCard, BorderLayout.SOUTH);
        add(topWrapper, BorderLayout.NORTH);

        // Recent Results Table
        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout(0, 12));
        tableCard.setBorder(new EmptyBorder(18, 20, 18, 20));

        JPanel tableHeader = new JPanel(new BorderLayout());
        tableHeader.setOpaque(false);
        JLabel tableTitle = new JLabel("My Recent Examination Results");
        tableTitle.setFont(AppTheme.FONT_H2);
        tableTitle.setForeground(AppTheme.NAVY_DARK);
        RoundedButton reviewBtn = new RoundedButton(
                "View Answer Breakdown", AppIcons.of(AppIcons.Kind.EYE, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        reviewBtn.addActionListener(e -> onViewSelectedBreakdown());
        tableHeader.add(tableTitle, BorderLayout.WEST);
        tableHeader.add(reviewBtn, BorderLayout.EAST);

        String[] cols = {"Exam Title", "Subject", "Score", "Percentage", "Status", "Time Taken", "Submitted At"};
        recentModel = new DefaultTableModel(cols, 0) {
            @Override public boolean isCellEditable(int row, int column) { return false; }
        };
        recentTable = new ModernTable(recentModel);
        recentTable.getColumnModel().getColumn(4).setCellRenderer(new ModernTable.StatusBadgeRenderer());

        tableCard.add(tableHeader, BorderLayout.NORTH);
        tableCard.add(ModernTable.wrapInScrollPane(recentTable), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    public void updateStudent(User updatedStudent) {
        this.student = updatedStudent;
        welcomeTitleLabel.setText("Welcome back, " + updatedStudent.getFullName() + "!");
    }

    public void refreshData() {
        try {
            DashboardStats stats = resultService.getStudentStats(student.getId());
            availableCard.setMetric(String.valueOf(stats.getPublishedExams()), "Ready to attempt");
            completedCard.setMetric(String.valueOf(stats.getTotalSubmissions()), "Completed exams");
            averageCard.setMetric(String.format("%.1f%%", stats.getAveragePercentage()), "Overall average");
            passRateCard.setMetric(String.format("%.0f%%", stats.getPassRatePercentage()), "Passed attempts");

            recentModel.setRowCount(0);
            List<ExamResult> all = resultService.getResultsForStudent(student.getId());
            int limit = Math.min(8, all.size());
            recentResults = all.subList(0, limit);
            for (ExamResult r : recentResults) {
                recentModel.addRow(new Object[]{
                        r.getExamTitle(),
                        r.getSubject(),
                        r.getScore() + " / " + r.getTotalMarks(),
                        String.format("%.1f%%", r.getPercentage()),
                        r.isPassed() ? "PASSED" : "FAILED",
                        r.getFormattedTimeTaken(),
                        UiUtils.formatDateTime(r.getSubmittedAt())
                });
            }
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load student overview: " + ex.getMessage());
        }
    }

    private void onViewSelectedBreakdown() {
        int row = recentTable.getSelectedRow();
        if (row < 0 || row >= recentResults.size()) {
            UiUtils.showError(this, "Please select a result row first to inspect its breakdown.");
            return;
        }
        new ResultDetailDialog(SwingUtilities.getWindowAncestor(this), recentResults.get(row), resultService)
                .setVisible(true);
    }
}
