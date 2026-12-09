package com.onlineexam.ui.admin;

import com.onlineexam.model.Exam;
import com.onlineexam.model.Question;
import com.onlineexam.service.ExamService;
import com.onlineexam.service.QuestionService;
import com.onlineexam.ui.components.ModernTable;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.JComboBox;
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

/**
 * Admin Question Bank panel for managing questions per examination.
 */
public class ManageQuestionsPanel extends JPanel {
    private final ExamService examService;
    private final QuestionService questionService;
    private final JComboBox<Exam> examCombo;
    private final JTextField searchField;
    private final JLabel summaryPill;
    private final DefaultTableModel tableModel;
    private final ModernTable table;

    private List<Question> allExamQuestions = new ArrayList<>();
    private List<Question> displayedQuestions = new ArrayList<>();
    private boolean updatingCombo = false;

    public ManageQuestionsPanel(ExamService examService, QuestionService questionService) {
        this.examService = examService;
        this.questionService = questionService;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 16));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        // Top Filter & Action Toolbar
        RoundedPanel toolbar = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        toolbar.setLayout(new BorderLayout(12, 8));
        toolbar.setBorder(new EmptyBorder(14, 18, 14, 18));

        JPanel leftSelector = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 0));
        leftSelector.setOpaque(false);

        JLabel examLbl = new JLabel("Select Exam:");
        examLbl.setFont(AppTheme.FONT_BODY_BOLD);
        examLbl.setForeground(AppTheme.NAVY_PRIMARY);

        examCombo = new JComboBox<>();
        examCombo.setFont(AppTheme.FONT_BODY);
        examCombo.setPreferredSize(new Dimension(260, 36));
        examCombo.addActionListener(e -> {
            if (!updatingCombo) {
                loadQuestionsForSelectedExam();
            }
        });

        searchField = UiUtils.createSearchField(14, "Filter questions...");
        searchField.setPreferredSize(new Dimension(200, 38));
        searchField.setToolTipText("Filter questions in selected exam");
        searchField.getDocument().addDocumentListener(new DocumentListener() {
            @Override public void insertUpdate(DocumentEvent e) { applyQuestionFilter(); }
            @Override public void removeUpdate(DocumentEvent e) { applyQuestionFilter(); }
            @Override public void changedUpdate(DocumentEvent e) { applyQuestionFilter(); }
        });

        summaryPill = new JLabel(" 0 Questions • 0 Marks ");
        summaryPill.setFont(AppTheme.FONT_SMALL_BOLD);
        summaryPill.setOpaque(true);
        summaryPill.setBackground(AppTheme.LIGHT_BLUE_BG);
        summaryPill.setForeground(AppTheme.NAVY_PRIMARY);
        summaryPill.setBorder(new EmptyBorder(6, 12, 6, 12));

        leftSelector.add(examLbl);
        leftSelector.add(examCombo);
        leftSelector.add(searchField);
        leftSelector.add(summaryPill);

        JPanel btnRow = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        btnRow.setOpaque(false);

        RoundedButton addBtn = new RoundedButton(
                "Add Question", AppIcons.of(AppIcons.Kind.PLUS, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        addBtn.addActionListener(e -> onAddQuestion());

        RoundedButton editBtn = new RoundedButton(
                "Edit", AppIcons.of(AppIcons.Kind.EDIT, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        editBtn.addActionListener(e -> onEditQuestion());

        RoundedButton deleteBtn = new RoundedButton(
                "Delete", AppIcons.of(AppIcons.Kind.TRASH, 14, Color.WHITE), RoundedButton.Variant.DANGER);
        deleteBtn.addActionListener(e -> onDeleteQuestion());

        btnRow.add(addBtn);
        btnRow.add(editBtn);
        btnRow.add(deleteBtn);

        toolbar.add(leftSelector, BorderLayout.WEST);
        toolbar.add(btnRow, BorderLayout.EAST);
        add(toolbar, BorderLayout.NORTH);

        // Questions Table Card
        RoundedPanel tableCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        tableCard.setLayout(new BorderLayout());
        tableCard.setBorder(new EmptyBorder(16, 18, 16, 18));

        String[] cols = {"ID", "Question", "Option A", "Option B", "Option C", "Option D", "Answer", "Marks"};
        tableModel = new DefaultTableModel(cols, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        table = new ModernTable(tableModel);
        table.getColumnModel().getColumn(0).setPreferredWidth(45);
        table.getColumnModel().getColumn(1).setPreferredWidth(260);
        table.getColumnModel().getColumn(6).setPreferredWidth(65);
        table.getColumnModel().getColumn(7).setPreferredWidth(65);

        tableCard.add(ModernTable.wrapInScrollPane(table), BorderLayout.CENTER);
        add(tableCard, BorderLayout.CENTER);

        refreshExamsAndQuestions(null);
    }

    public void selectExamAndRefresh(int examId) {
        refreshExamsAndQuestions(examId);
    }

    public void refreshExamsAndQuestions(Integer preferredExamId) {
        try {
            Exam prevSelected = (Exam) examCombo.getSelectedItem();
            Integer targetId = preferredExamId != null ? preferredExamId
                    : (prevSelected != null ? prevSelected.getId() : null);

            List<Exam> exams = examService.getAllExams();
            updatingCombo = true;
            examCombo.removeAllItems();
            Exam toSelect = null;
            for (Exam ex : exams) {
                examCombo.addItem(ex);
                if (targetId != null && ex.getId() == targetId) {
                    toSelect = ex;
                }
            }
            if (toSelect != null) {
                examCombo.setSelectedItem(toSelect);
            } else if (!exams.isEmpty()) {
                examCombo.setSelectedIndex(0);
            }
            updatingCombo = false;

            loadQuestionsForSelectedExam();
        } catch (Exception ex) {
            updatingCombo = false;
            UiUtils.showError(this, "Failed to load exams: " + ex.getMessage());
        }
    }

    private void loadQuestionsForSelectedExam() {
        Exam selected = (Exam) examCombo.getSelectedItem();
        allExamQuestions = new ArrayList<>();
        if (selected == null) {
            displayedQuestions = new ArrayList<>();
            tableModel.setRowCount(0);
            summaryPill.setText(" No Exam Selected ");
            return;
        }
        try {
            allExamQuestions = questionService.getQuestionsForExam(selected.getId());
            applyQuestionFilter();
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load questions: " + ex.getMessage());
        }
    }

    private void applyQuestionFilter() {
        String qFilter = searchField.getText() == null ? "" : searchField.getText().trim().toLowerCase();
        tableModel.setRowCount(0);
        displayedQuestions = new ArrayList<>();
        int totalMarks = 0;
        for (Question q : allExamQuestions) {
            totalMarks += q.getMarks();
            if (qFilter.isEmpty()
                    || q.getQuestionText().toLowerCase().contains(qFilter)
                    || q.getOptionA().toLowerCase().contains(qFilter)
                    || q.getOptionB().toLowerCase().contains(qFilter)
                    || q.getOptionC().toLowerCase().contains(qFilter)
                    || q.getOptionD().toLowerCase().contains(qFilter)) {
                displayedQuestions.add(q);
                tableModel.addRow(new Object[]{
                        q.getId(),
                        q.getQuestionText(),
                        q.getOptionA(),
                        q.getOptionB(),
                        q.getOptionC(),
                        q.getOptionD(),
                        q.getCorrectOption(),
                        q.getMarks()
                });
            }
        }
        summaryPill.setText(" " + allExamQuestions.size() + " Questions • " + totalMarks + " Marks ");
    }

    private Question getSelectedQuestion() {
        int row = table.getSelectedRow();
        if (row < 0 || row >= displayedQuestions.size()) {
            UiUtils.showError(this, "Please select a question from the table first.");
            return null;
        }
        return displayedQuestions.get(row);
    }

    private void onAddQuestion() {
        Exam selected = (Exam) examCombo.getSelectedItem();
        if (selected == null) {
            UiUtils.showError(this, "Create an exam first before adding questions.");
            return;
        }
        QuestionEditorDialog dlg = new QuestionEditorDialog(
                SwingUtilities.getWindowAncestor(this), questionService, selected.getId(), null);
        dlg.setVisible(true);
        if (dlg.isSaved()) {
            refreshExamsAndQuestions(selected.getId());
        }
    }

    private void onEditQuestion() {
        Exam selectedExam = (Exam) examCombo.getSelectedItem();
        Question q = getSelectedQuestion();
        if (selectedExam == null || q == null) return;
        QuestionEditorDialog dlg = new QuestionEditorDialog(
                SwingUtilities.getWindowAncestor(this), questionService, selectedExam.getId(), q);
        dlg.setVisible(true);
        if (dlg.isSaved()) {
            refreshExamsAndQuestions(selectedExam.getId());
        }
    }

    private void onDeleteQuestion() {
        Exam selectedExam = (Exam) examCombo.getSelectedItem();
        Question q = getSelectedQuestion();
        if (selectedExam == null || q == null) return;
        if (!UiUtils.showConfirm(this, "Delete Question", "Remove question #" + q.getId() + " from this exam?")) {
            return;
        }
        try {
            questionService.deleteQuestion(q.getId(), selectedExam.getId());
            refreshExamsAndQuestions(selectedExam.getId());
        } catch (Exception ex) {
            UiUtils.showError(this, "Could not delete question: " + ex.getMessage());
        }
    }
}
