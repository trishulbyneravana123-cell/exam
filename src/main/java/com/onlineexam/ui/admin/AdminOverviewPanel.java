package com.onlineexam.ui.admin;

import com.onlineexam.model.DashboardStats;
import com.onlineexam.model.ExamResult;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.StatCard;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.util.List;
import java.util.function.Consumer;

/**
 * Admin overview dashboard showing live KPI stat cards, quick actions, and recent submissions.
 */
public class AdminOverviewPanel extends JPanel {
    private final ResultService resultService;
    private final StatCard examsCard;
    private final StatCard questionsCard;
    private final StatCard studentsCard;
    private final StatCard resultsCard;
    private final DefaultTableModel recentTableModel;

    public AdminOverviewPanel(ResultService resultService, Consumer<String> navigateCallback) {
        this.resultService = resultService;
        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 20));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        // Top KPI Row
        JPanel kpiGrid = new JPanel(new GridLayout(1, 4, 16, 16));
        kpiGrid.setOpaque(false);

        examsCard = new StatCard("Examinations", "0", "0 published", AppTheme.NAVY_PRIMARY, AppIcons.Kind.EXAMS);
        questionsCard = new StatCard("Question Bank", "0", "Across all exams", AppTheme.BLUE_ACCENT, AppIcons.Kind.QUESTIONS);
        studentsCard = new StatCard("Students", "0", "Registered accounts", new Color(14, 116, 144), AppIcons.Kind.STUDENTS);
        resultsCard = new StatCard("Submissions", "0", "Avg: 0.0%", new Color(22, 163, 74), AppIcons.Kind.RESULTS);

        kpiGrid.add(examsCard);
        kpiGrid.add(questionsCard);
        kpiGrid.add(studentsCard);
        kpiGrid.add(resultsCard);

        // Quick Action Bar
        RoundedPanel actionsCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        actionsCard.setLayout(new BorderLayout(16, 0));
        actionsCard.setBorder(new EmptyBorder(16, 20, 16, 20));

        JPanel actionText = new JPanel();
        actionText.setOpaque(false);
        actionText.setLayout(new BoxLayout(actionText, BoxLayout.Y_AXIS));
        JLabel qaTitle = new JLabel("Quick Administration Actions");
        qaTitle.setFont(AppTheme.FONT_H3);
        qaTitle.setForeground(AppTheme.NAVY_DARK);
        JLabel qaSub = new JLabel("Jump straight to creating examinations, building question banks, or auditing results.");
        qaSub.setFont(AppTheme.FONT_SMALL);
        qaSub.setForeground(AppTheme.TEXT_SECONDARY);
        actionText.add(qaTitle);
        actionText.add(Box.createVerticalStrut(2));
        actionText.add(qaSub);

        JPanel actionBtns = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 0));
        actionBtns.setOpaque(false);
        RoundedButton manageExamsBtn = new RoundedButton(
                "Manage Exams", AppIcons.of(AppIcons.Kind.EXAMS, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        manageExamsBtn.addActionListener(e -> navigateCallback.accept("exams"));
        RoundedButton questionBankBtn = new RoundedButton(
                "Question Bank", AppIcons.of(AppIcons.Kind.QUESTIONS, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        questionBankBtn.addActionListener(e -> navigateCallback.accept("questions"));
        RoundedButton viewResultsBtn = new RoundedButton(
                "View All Results", AppIcons.of(AppIcons.Kind.RESULTS, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        viewResultsBtn.addActionListener(e -> navigateCallback.accept("results"));

        actionBtns.add(manageExamsBtn);
        actionBtns.add(questionBankBtn);
        actionBtns.add(viewResultsBtn);

        actionsCard.add(actionText, BorderLayout.CENTER);
        actionsCard.add(actionBtns, BorderLayout.EAST);

        JPanel topSection = new JPanel(new BorderLayout(0, 16));
        topSection.setOpaque(false);
        topSection.add(kpiGrid, BorderLayout.NORTH);
        topSection.add(actionsCard, BorderLayout.SOUTH);
        add(topSection, BorderLayout.NORTH);

        // Recent Submissions Table Card
        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout(0, 12));
        tableCard.setBorder(new EmptyBorder(18, 20, 18, 20));

        JPanel tableHeader = new JPanel(new BorderLayout());
        tableHeader.setOpaque(false);
        JLabel tableTitle = new JLabel("Recent Exam Submissions");
        tableTitle.setFont(AppTheme.FONT_H2);
        tableTitle.setForeground(AppTheme.NAVY_DARK);
        RoundedButton refreshBtn = new RoundedButton(
                "Refresh", AppIcons.of(AppIcons.Kind.REFRESH, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        refreshBtn.addActionListener(e -> refreshData());
        tableHeader.add(tableTitle, BorderLayout.WEST);
        tableHeader.add(refreshBtn, BorderLayout.EAST);

        String[] cols = {"Student", "Exam", "Score", "Percentage", "Status", "Time Taken", "Submitted At"};
        recentTableModel = new DefaultTableModel(cols, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        ModernTable table = new ModernTable(recentTableModel);
        table.getColumnModel().getColumn(4).setCellRenderer(new ModernTable.StatusBadgeRenderer());

        tableCard.add(tableHeader, BorderLayout.NORTH);
        tableCard.add(ModernTable.wrapInScrollPane(table), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    public void refreshData() {
        try {
            DashboardStats stats = resultService.getAdminStats();
            examsCard.setMetric(
                    String.valueOf(stats.getTotalExams()),
                    stats.getPublishedExams() + " published  •  "
                            + (stats.getTotalExams() - stats.getPublishedExams()) + " draft"
            );
            questionsCard.setMetric(String.valueOf(stats.getTotalQuestions()), "Multiple-choice items");
            studentsCard.setMetric(String.valueOf(stats.getTotalStudents()), "Active learner accounts");
            resultsCard.setMetric(
                    String.valueOf(stats.getTotalSubmissions()),
                    String.format("Avg %.1f%%  •  Pass %.0f%%",
                            stats.getAveragePercentage(), stats.getPassRatePercentage())
            );

            recentTableModel.setRowCount(0);
            List<ExamResult> all = resultService.getAllResults();
            int limit = Math.min(10, all.size());
            for (int i = 0; i < limit; i++) {
                ExamResult r = all.get(i);
                recentTableModel.addRow(new Object[]{
                        r.getStudentName(),
                        r.getExamTitle(),
                        r.getScore() + " / " + r.getTotalMarks(),
                        String.format("%.1f%%", r.getPercentage()),
                        r.isPassed() ? "PASSED" : "FAILED",
                        r.getFormattedTimeTaken(),
                        UiUtils.formatDateTime(r.getSubmittedAt())
                });
            }
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load dashboard overview: " + ex.getMessage());
        }
    }
}
