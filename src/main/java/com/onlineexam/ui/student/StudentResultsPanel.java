package com.onlineexam.ui.student;

import com.onlineexam.model.ExamResult;
import com.onlineexam.model.User;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.shared.ResultDetailDialog;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.FlowLayout;
import java.util.ArrayList;
import java.util.List;

/**
 * Student panel listing personal exam results with drill-down answer review.
 */
public class StudentResultsPanel extends JPanel {
    private final User student;
    private final ResultService resultService;
    private final DefaultTableModel tableModel;
    private final ModernTable table;
    private List<ExamResult> results = new ArrayList<>();

    public StudentResultsPanel(User student, ResultService resultService) {
        this.student = student;
        this.resultService = resultService;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 16));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        RoundedPanel toolbar = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        toolbar.setLayout(new BorderLayout());
        toolbar.setBorder(new EmptyBorder(14, 18, 14, 18));

        JLabel title = new JLabel("My Examination History");
        title.setFont(AppTheme.FONT_H2);
        title.setForeground(AppTheme.NAVY_DARK);

        JPanel actions = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        actions.setOpaque(false);

        RoundedButton viewBtn = new RoundedButton(
                "View Answer Breakdown", AppIcons.of(AppIcons.Kind.EYE, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        viewBtn.addActionListener(e -> onViewBreakdown());

        RoundedButton refreshBtn = new RoundedButton(
                "Refresh", AppIcons.of(AppIcons.Kind.REFRESH, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        refreshBtn.addActionListener(e -> refreshData());

        actions.add(viewBtn);
        actions.add(refreshBtn);

        toolbar.add(title, BorderLayout.WEST);
        toolbar.add(actions, BorderLayout.EAST);
        add(toolbar, BorderLayout.NORTH);

        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout());
        tableCard.setBorder(new EmptyBorder(16, 18, 16, 18));

        String[] cols = {"Attempt ID", "Exam Title", "Subject", "Score", "Percentage", "Status", "Time Taken", "Submitted At"};
        tableModel = new DefaultTableModel(cols, 0) {
            @Override public boolean isCellEditable(int row, int column) { return false; }
        };
        table = new ModernTable(tableModel);
        table.getColumnModel().getColumn(0).setPreferredWidth(75);
        table.getColumnModel().getColumn(1).setPreferredWidth(230);
        table.getColumnModel().getColumn(5).setCellRenderer(new ModernTable.StatusBadgeRenderer());

        tableCard.add(ModernTable.wrapInScrollPane(table), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    public void refreshData() {
        try {
            results = resultService.getResultsForStudent(student.getId());
            tableModel.setRowCount(0);
            for (ExamResult r : results) {
                tableModel.addRow(new Object[]{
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
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load results: " + ex.getMessage());
        }
    }

    private void onViewBreakdown() {
        int row = table.getSelectedRow();
        if (row < 0 || row >= results.size()) {
            UiUtils.showError(this, "Please select an exam attempt to view its answer breakdown.");
            return;
        }
        ExamResult selected = results.get(row);
        new ResultDetailDialog(SwingUtilities.getWindowAncestor(this), selected, resultService).setVisible(true);
    }
}
