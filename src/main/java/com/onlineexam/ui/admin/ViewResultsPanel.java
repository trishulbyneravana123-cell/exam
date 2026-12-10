package com.onlineexam.ui.admin;

import com.onlineexam.model.Exam;
import com.onlineexam.model.ExamResult;
import com.onlineexam.service.ExamService;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.shared.ResultDetailDialog;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JComboBox;
import javax.swing.JFileChooser;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JTextField;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;
import javax.swing.event.DocumentEvent;
import javax.swing.event.DocumentListener;
import javax.swing.filechooser.FileNameExtensionFilter;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.io.File;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Admin Results Explorer supporting exam/student filtering, answer breakdown, and CSV export.
 */
public class ViewResultsPanel extends JPanel {
    private final ResultService resultService;
    private final ExamService examService;
    private final JComboBox<String> examFilterCombo;
    private final JTextField studentSearchField;
    private final DefaultTableModel tableModel;
    private final ModernTable table;

    private List<ExamResult> allResults = new ArrayList<>();
    private List<ExamResult> filteredResults = new ArrayList<>();
    private boolean updatingFilters = false;

    public ViewResultsPanel(ResultService resultService, ExamService examService) {
        this.resultService = resultService;
        this.examService = examService;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 16));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        RoundedPanel toolbar = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        toolbar.setLayout(new BorderLayout(12, 8));
        toolbar.setBorder(new EmptyBorder(14, 18, 14, 18));

        JPanel filters = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 0));
        filters.setOpaque(false);

        JLabel examLbl = new JLabel("Exam:");
        examLbl.setFont(AppTheme.FONT_BODY_BOLD);
        examLbl.setForeground(AppTheme.NAVY_PRIMARY);
        examFilterCombo = new JComboBox<>();
        examFilterCombo.setPreferredSize(new Dimension(220, 36));
        examFilterCombo.addActionListener(e -> {
            if (!updatingFilters) applyFilters();
        });

        studentSearchField = UiUtils.createSearchField(16, "Search student or exam...");
        studentSearchField.setPreferredSize(new Dimension(225, 38));
        studentSearchField.setToolTipText("Search by student name, USN, username, or exam title");
        studentSearchField.getDocument().addDocumentListener(new DocumentListener() {
            @Override public void insertUpdate(DocumentEvent e) { applyFilters(); }
            @Override public void removeUpdate(DocumentEvent e) { applyFilters(); }
            @Override public void changedUpdate(DocumentEvent e) { applyFilters(); }
        });

        filters.add(examLbl);
        filters.add(examFilterCombo);
        filters.add(studentSearchField);

        JPanel actions = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        actions.setOpaque(false);

        RoundedButton breakdownBtn = new RoundedButton(
                "View Answer Breakdown", AppIcons.of(AppIcons.Kind.EYE, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        breakdownBtn.addActionListener(e -> onViewBreakdown());

        RoundedButton exportBtn = new RoundedButton(
                "Export CSV", AppIcons.of(AppIcons.Kind.EXPORT, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        exportBtn.addActionListener(e -> onExportCsv());

        RoundedButton refreshBtn = new RoundedButton(
                "Refresh", AppIcons.of(AppIcons.Kind.REFRESH, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        refreshBtn.addActionListener(e -> refreshData());

        actions.add(breakdownBtn);
        actions.add(exportBtn);
        actions.add(refreshBtn);

        toolbar.add(filters, BorderLayout.WEST);
        toolbar.add(actions, BorderLayout.EAST);
        add(toolbar, BorderLayout.NORTH);

        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout());
        tableCard.setBorder(new EmptyBorder(16, 18, 16, 18));

        String[] cols = {"ID", "Student", "USN", "Username", "Exam", "Score", "Percentage", "Status", "Time", "Submitted At"};
        tableModel = new DefaultTableModel(cols, 0) {
            @Override public boolean isCellEditable(int row, int column) { return false; }
        };
        table = new ModernTable(tableModel);
        table.getColumnModel().getColumn(0).setPreferredWidth(45);
        table.getColumnModel().getColumn(4).setPreferredWidth(210);
        table.getColumnModel().getColumn(7).setCellRenderer(new ModernTable.StatusBadgeRenderer());

        tableCard.add(ModernTable.wrapInScrollPane(table), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    public void refreshData() {
        try {
            updatingFilters = true;
            String prevExam = (String) examFilterCombo.getSelectedItem();
            examFilterCombo.removeAllItems();
            examFilterCombo.addItem("All Examinations");
            for (Exam ex : examService.getAllExams()) {
                examFilterCombo.addItem(ex.getTitle());
            }
            if (prevExam != null) {
                examFilterCombo.setSelectedItem(prevExam);
            }
            updatingFilters = false;

            allResults = resultService.getAllResults();
            applyFilters();
        } catch (Exception ex) {
            updatingFilters = false;
            UiUtils.showError(this, "Failed to load results: " + ex.getMessage());
        }
    }

    private void applyFilters() {
        String selectedExam = (String) examFilterCombo.getSelectedItem();
        boolean filterExam = selectedExam != null && !"All Examinations".equals(selectedExam);
        String q = studentSearchField.getText() == null ? "" : studentSearchField.getText().trim().toLowerCase();

        filteredResults = new ArrayList<>();
        tableModel.setRowCount(0);
        for (ExamResult r : allResults) {
            boolean matchesExam = !filterExam || selectedExam.equals(r.getExamTitle());
            boolean matchesStudentOrExam = q.isEmpty()
                    || r.getStudentName().toLowerCase().contains(q)
                    || (r.getStudentUsn() != null && r.getStudentUsn().toLowerCase().contains(q))
                    || r.getStudentUsername().toLowerCase().contains(q)
                    || r.getExamTitle().toLowerCase().contains(q);
            if (matchesExam && matchesStudentOrExam) {
                filteredResults.add(r);
                tableModel.addRow(new Object[]{
                        r.getId(),
                        r.getStudentName(),
                        (r.getStudentUsn() != null && !r.getStudentUsn().isBlank()) ? r.getStudentUsn() : "—",
                        r.getStudentUsername(),
                        r.getExamTitle(),
                        r.getScore() + " / " + r.getTotalMarks(),
                        String.format("%.1f%%", r.getPercentage()),
                        r.isPassed() ? "PASSED" : "FAILED",
                        r.getFormattedTimeTaken(),
                        UiUtils.formatDateTime(r.getSubmittedAt())
                });
            }
        }
    }

    private void onViewBreakdown() {
        int row = table.getSelectedRow();
        if (row < 0 || row >= filteredResults.size()) {
            UiUtils.showError(this, "Please select a submission row to view its breakdown.");
            return;
        }
        ExamResult selected = filteredResults.get(row);
        new ResultDetailDialog(SwingUtilities.getWindowAncestor(this), selected, resultService).setVisible(true);
    }

    private void onExportCsv() {
        if (filteredResults.isEmpty()) {
            UiUtils.showError(this, "There are no results to export.");
            return;
        }
        JFileChooser chooser = new JFileChooser();
        chooser.setDialogTitle("Export Exam Results to CSV");
        chooser.setFileFilter(new FileNameExtensionFilter("CSV Files (*.csv)", "csv"));
        chooser.setSelectedFile(new File("exam_results.csv"));
        if (chooser.showSaveDialog(this) == JFileChooser.APPROVE_OPTION) {
            File file = chooser.getSelectedFile();
            Path path = file.getName().toLowerCase().endsWith(".csv")
                    ? file.toPath()
                    : new File(file.getAbsolutePath() + ".csv").toPath();
            try {
                resultService.exportResultsToCsv(filteredResults, path);
                UiUtils.showInfo(this, "Export Complete",
                        "Exported " + filteredResults.size() + " result(s) to:\n" + path);
            } catch (Exception ex) {
                UiUtils.showError(this, "Failed to export CSV: " + ex.getMessage());
            }
        }
    }
}
