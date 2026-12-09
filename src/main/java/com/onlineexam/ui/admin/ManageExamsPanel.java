package com.onlineexam.ui.admin;

import com.onlineexam.model.Exam;
import com.onlineexam.model.User;
import com.onlineexam.service.ExamService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JTextField;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;
import javax.swing.event.DocumentEvent;
import javax.swing.event.DocumentListener;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * Admin panel for creating, editing, publishing/unpublishing, and deleting examinations.
 */
public class ManageExamsPanel extends JPanel {
    private final ExamService examService;
    private final User currentUser;
    private final Consumer<Exam> openQuestionsForExam;
    private final DefaultTableModel tableModel;
    private final ModernTable table;
    private final JTextField searchField;

    private List<Exam> allExams = new ArrayList<>();
    private List<Exam> displayedExams = new ArrayList<>();

    public ManageExamsPanel(ExamService examService, User currentUser, Consumer<Exam> openQuestionsForExam) {
        this.examService = examService;
        this.currentUser = currentUser;
        this.openQuestionsForExam = openQuestionsForExam;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 16));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        // Top Toolbar Card
        RoundedPanel toolbar = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        toolbar.setLayout(new BorderLayout(12, 0));
        toolbar.setBorder(new EmptyBorder(14, 18, 14, 18));

        JPanel searchBox = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 0));
        searchBox.setOpaque(false);
        searchField = UiUtils.createSearchField(20, "Search exams by title or subject...");
        searchField.setPreferredSize(new Dimension(280, 38));
        searchField.getDocument().addDocumentListener(new DocumentListener() {
            @Override
            public void insertUpdate(DocumentEvent e) { applyFilter(); }
            @Override
            public void removeUpdate(DocumentEvent e) { applyFilter(); }
            @Override
            public void changedUpdate(DocumentEvent e) { applyFilter(); }
        });
        searchBox.add(searchField);

        JPanel btnRow = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        btnRow.setOpaque(false);

        RoundedButton createBtn = new RoundedButton(
                "Create Exam", AppIcons.of(AppIcons.Kind.PLUS, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        createBtn.addActionListener(e -> onCreateExam());

        RoundedButton editBtn = new RoundedButton(
                "Edit", AppIcons.of(AppIcons.Kind.EDIT, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        editBtn.addActionListener(e -> onEditExam());

        RoundedButton publishBtn = new RoundedButton(
                "Activate / Deactivate", AppIcons.of(AppIcons.Kind.TOGGLE, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.SOFT_BLUE);
        publishBtn.addActionListener(e -> onTogglePublish());

        RoundedButton questionsBtn = new RoundedButton(
                "Manage Questions", AppIcons.of(AppIcons.Kind.QUESTIONS, 14, Color.WHITE), RoundedButton.Variant.ACCENT);
        questionsBtn.addActionListener(e -> onOpenQuestions());

        RoundedButton deleteBtn = new RoundedButton(
                "Delete", AppIcons.of(AppIcons.Kind.TRASH, 14, Color.WHITE), RoundedButton.Variant.DANGER);
        deleteBtn.addActionListener(e -> onDeleteExam());

        btnRow.add(createBtn);
        btnRow.add(editBtn);
        btnRow.add(publishBtn);
        btnRow.add(questionsBtn);
        btnRow.add(deleteBtn);

        toolbar.add(searchBox, BorderLayout.WEST);
        toolbar.add(btnRow, BorderLayout.EAST);
        add(toolbar, BorderLayout.NORTH);

        // Exams Table Card
        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout());
        tableCard.setBorder(new EmptyBorder(16, 18, 16, 18));

        String[] cols = {"ID", "Exam Title", "Subject", "Duration", "Questions", "Total Marks", "Pass Marks", "Policy", "Status", "Attempts"};
        tableModel = new DefaultTableModel(cols, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        table = new ModernTable(tableModel);
        table.getColumnModel().getColumn(0).setPreferredWidth(45);
        table.getColumnModel().getColumn(1).setPreferredWidth(210);
        table.getColumnModel().getColumn(8).setCellRenderer(new ModernTable.StatusBadgeRenderer());

        tableCard.add(ModernTable.wrapInScrollPane(table), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshData();
    }

    public void refreshData() {
        try {
            allExams = examService.getAllExams();
            applyFilter();
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load exams: " + ex.getMessage());
        }
    }

    private void applyFilter() {
        String query = searchField.getText() == null ? "" : searchField.getText().trim().toLowerCase();
        displayedExams = new ArrayList<>();
        tableModel.setRowCount(0);
        for (Exam exam : allExams) {
            if (query.isEmpty()
                    || exam.getTitle().toLowerCase().contains(query)
                    || exam.getSubject().toLowerCase().contains(query)) {
                displayedExams.add(exam);
                tableModel.addRow(new Object[]{
                        exam.getId(),
                        exam.getTitle(),
                        exam.getSubject(),
                        exam.getDurationMinutes() + " min",
                        exam.getQuestionCount(),
                        exam.getTotalMarks(),
                        exam.getPassingMarks(),
                        exam.isAllowMultipleAttempts() ? "Multiple" : "Single",
                        exam.isPublished() ? "PUBLISHED" : "DRAFT",
                        exam.getAttemptCount()
                });
            }
        }
    }

    private Exam getSelectedExam() {
        int row = table.getSelectedRow();
        if (row < 0 || row >= displayedExams.size()) {
            UiUtils.showError(this, "Please select an exam from the table first.");
            return null;
        }
        return displayedExams.get(row);
    }

    private void onCreateExam() {
        ExamEditorDialog dlg = new ExamEditorDialog(
                SwingUtilities.getWindowAncestor(this), examService, currentUser, null);
        dlg.setVisible(true);
        if (dlg.isSaved()) {
            refreshData();
        }
    }

    private void onEditExam() {
        Exam selected = getSelectedExam();
        if (selected == null) return;
        ExamEditorDialog dlg = new ExamEditorDialog(
                SwingUtilities.getWindowAncestor(this), examService, currentUser, selected);
        dlg.setVisible(true);
        if (dlg.isSaved()) {
            refreshData();
        }
    }

    private void onTogglePublish() {
        Exam selected = getSelectedExam();
        if (selected == null) return;
        boolean nextState = !selected.isPublished();
        String actionWord = nextState ? "Activate (Publish)" : "Deactivate (Unpublish)";
        if (!UiUtils.showConfirm(this, "Confirm Status Change",
                actionWord + " exam '" + selected.getTitle() + "'?")) {
            return;
        }
        try {
            examService.setPublished(selected.getId(), nextState);
            refreshData();
            UiUtils.showInfo(this, "Status Updated",
                    "Exam '" + selected.getTitle() + "' is now " + (nextState ? "ACTIVE (Published)" : "INACTIVE (Draft)") + ".");
        } catch (IllegalArgumentException ex) {
            UiUtils.showError(this, ex.getMessage());
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to update status: " + ex.getMessage());
        }
    }

    private void onOpenQuestions() {
        Exam selected = getSelectedExam();
        if (selected == null) return;
        openQuestionsForExam.accept(selected);
    }

    private void onDeleteExam() {
        Exam selected = getSelectedExam();
        if (selected == null) return;
        boolean confirmed = UiUtils.showConfirm(this, "Confirm Deletion",
                "Delete exam '" + selected.getTitle() + "'?\nThis will permanently remove all its questions and student results.");
        if (!confirmed) return;
        try {
            examService.deleteExam(selected.getId());
            refreshData();
        } catch (Exception ex) {
            UiUtils.showError(this, "Could not delete exam: " + ex.getMessage());
        }
    }
}
