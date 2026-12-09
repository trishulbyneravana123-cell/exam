package com.onlineexam.ui.admin;

import com.onlineexam.model.Question;
import com.onlineexam.service.QuestionService;
import com.onlineexam.service.ValidationService;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JComboBox;
import javax.swing.JDialog;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTextArea;
import javax.swing.JTextField;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.awt.Window;

/**
 * Modal dialog for adding or editing a multiple-choice question.
 */
public class QuestionEditorDialog extends JDialog {
    private boolean saved = false;

    public QuestionEditorDialog(Window owner, QuestionService questionService, int examId, Question existing) {
        super(owner, existing == null ? "Add Question" : "Edit Question", ModalityType.APPLICATION_MODAL);
        setSize(600, 620);
        setResizable(false);
        setLocationRelativeTo(owner);
        setLayout(new BorderLayout());
        getContentPane().setBackground(Color.WHITE);

        JPanel form = new JPanel();
        form.setBackground(Color.WHITE);
        form.setLayout(new BoxLayout(form, BoxLayout.Y_AXIS));
        form.setBorder(new EmptyBorder(20, 24, 14, 24));

        JLabel titleHead = new JLabel(existing == null ? "New Multiple-Choice Question" : "Edit Question #" + existing.getId());
        titleHead.setFont(AppTheme.FONT_H2);
        titleHead.setForeground(AppTheme.NAVY_DARK);
        titleHead.setAlignmentX(LEFT_ALIGNMENT);

        JTextArea questionArea = UiUtils.createTextArea(3, 30);
        JScrollPane qScroll = new JScrollPane(questionArea);
        qScroll.setBorder(BorderFactory.createLineBorder(AppTheme.BORDER_SUBTLE, 1));
        qScroll.setAlignmentX(LEFT_ALIGNMENT);
        qScroll.setMaximumSize(new Dimension(Integer.MAX_VALUE, 84));

        JTextField optA = UiUtils.createTextField(24);
        JTextField optB = UiUtils.createTextField(24);
        JTextField optC = UiUtils.createTextField(24);
        JTextField optD = UiUtils.createTextField(24);
        optA.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));
        optB.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));
        optC.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));
        optD.setMaximumSize(new Dimension(Integer.MAX_VALUE, 36));
        optA.setAlignmentX(LEFT_ALIGNMENT);
        optB.setAlignmentX(LEFT_ALIGNMENT);
        optC.setAlignmentX(LEFT_ALIGNMENT);
        optD.setAlignmentX(LEFT_ALIGNMENT);

        JComboBox<String> correctCombo = new JComboBox<>(new String[]{"A", "B", "C", "D"});
        correctCombo.setFont(AppTheme.FONT_BODY_BOLD);
        correctCombo.setBackground(Color.WHITE);

        JTextField marksField = UiUtils.createTextField(8);
        marksField.setText("10");

        JTextArea explanationArea = UiUtils.createTextArea(2, 30);
        JScrollPane expScroll = new JScrollPane(explanationArea);
        expScroll.setBorder(BorderFactory.createLineBorder(AppTheme.BORDER_SUBTLE, 1));
        expScroll.setAlignmentX(LEFT_ALIGNMENT);
        expScroll.setMaximumSize(new Dimension(Integer.MAX_VALUE, 68));

        if (existing != null) {
            questionArea.setText(existing.getQuestionText());
            optA.setText(existing.getOptionA());
            optB.setText(existing.getOptionB());
            optC.setText(existing.getOptionC());
            optD.setText(existing.getOptionD());
            correctCombo.setSelectedItem(existing.getCorrectOption());
            marksField.setText(String.valueOf(existing.getMarks()));
            explanationArea.setText(existing.getExplanation());
        }

        JPanel metaRow = new JPanel(new GridLayout(1, 2, 16, 0));
        metaRow.setOpaque(false);
        metaRow.setAlignmentX(LEFT_ALIGNMENT);
        metaRow.setMaximumSize(new Dimension(Integer.MAX_VALUE, 62));

        JPanel correctCol = new JPanel();
        correctCol.setOpaque(false);
        correctCol.setLayout(new BoxLayout(correctCol, BoxLayout.Y_AXIS));
        correctCol.add(UiUtils.createFieldLabel("Correct Option"));
        correctCol.add(Box.createVerticalStrut(4));
        correctCol.add(correctCombo);

        JPanel marksCol = new JPanel();
        marksCol.setOpaque(false);
        marksCol.setLayout(new BoxLayout(marksCol, BoxLayout.Y_AXIS));
        marksCol.add(UiUtils.createFieldLabel("Marks"));
        marksCol.add(Box.createVerticalStrut(4));
        marksCol.add(marksField);

        metaRow.add(correctCol);
        metaRow.add(marksCol);

        form.add(titleHead);
        form.add(Box.createVerticalStrut(12));
        form.add(UiUtils.createFieldLabel("Question Prompt"));
        form.add(Box.createVerticalStrut(4));
        form.add(qScroll);
        form.add(Box.createVerticalStrut(10));
        form.add(UiUtils.createFieldLabel("Option A"));
        form.add(Box.createVerticalStrut(3));
        form.add(optA);
        form.add(Box.createVerticalStrut(8));
        form.add(UiUtils.createFieldLabel("Option B"));
        form.add(Box.createVerticalStrut(3));
        form.add(optB);
        form.add(Box.createVerticalStrut(8));
        form.add(UiUtils.createFieldLabel("Option C"));
        form.add(Box.createVerticalStrut(3));
        form.add(optC);
        form.add(Box.createVerticalStrut(8));
        form.add(UiUtils.createFieldLabel("Option D"));
        form.add(Box.createVerticalStrut(3));
        form.add(optD);
        form.add(Box.createVerticalStrut(10));
        form.add(metaRow);
        form.add(Box.createVerticalStrut(10));
        form.add(UiUtils.createFieldLabel("Explanation (shown on review, optional)"));
        form.add(Box.createVerticalStrut(4));
        form.add(expScroll);

        add(form, BorderLayout.CENTER);

        JPanel footer = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 12));
        footer.setBackground(AppTheme.BG_CANVAS);

        RoundedButton cancelBtn = new RoundedButton("Cancel", RoundedButton.Variant.OUTLINE);
        cancelBtn.addActionListener(e -> dispose());

        RoundedButton saveBtn = new RoundedButton(
                existing == null ? "Add Question" : "Save Question", RoundedButton.Variant.PRIMARY);
        saveBtn.addActionListener(e -> {
            try {
                int marks = ValidationService.parsePositiveInt(marksField.getText(), "Marks", 1, 100);
                String correct = (String) correctCombo.getSelectedItem();
                if (existing == null) {
                    questionService.addQuestion(examId, questionArea.getText(),
                            optA.getText(), optB.getText(), optC.getText(), optD.getText(),
                            correct, marks, explanationArea.getText());
                } else {
                    questionService.updateQuestion(existing, questionArea.getText(),
                            optA.getText(), optB.getText(), optC.getText(), optD.getText(),
                            correct, marks, explanationArea.getText());
                }
                saved = true;
                dispose();
            } catch (IllegalArgumentException ex) {
                UiUtils.showError(this, ex.getMessage());
            } catch (Exception ex) {
                UiUtils.showError(this, "Database error: " + ex.getMessage());
            }
        });
        getRootPane().setDefaultButton(saveBtn);

        footer.add(cancelBtn);
        footer.add(saveBtn);
        add(footer, BorderLayout.SOUTH);
    }

    public boolean isSaved() {
        return saved;
    }
}
