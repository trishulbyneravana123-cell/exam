package com.onlineexam.ui.admin;

import com.onlineexam.model.Exam;
import com.onlineexam.model.User;
import com.onlineexam.service.ExamService;
import com.onlineexam.service.ValidationService;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JCheckBox;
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
 * Modal dialog to create or edit an examination.
 */
public class ExamEditorDialog extends JDialog {
    private boolean saved = false;

    public ExamEditorDialog(Window owner, ExamService examService, User currentUser, Exam existingExam) {
        super(owner, existingExam == null ? "Create New Examination" : "Edit Examination", ModalityType.APPLICATION_MODAL);
        setSize(540, 575);
        setResizable(false);
        setLocationRelativeTo(owner);
        setLayout(new BorderLayout());
        getContentPane().setBackground(Color.WHITE);

        JPanel form = new JPanel();
        form.setBackground(Color.WHITE);
        form.setLayout(new BoxLayout(form, BoxLayout.Y_AXIS));
        form.setBorder(new EmptyBorder(22, 26, 16, 26));

        JLabel titleHead = new JLabel(existingExam == null ? "New Examination Details" : "Update Examination");
        titleHead.setFont(AppTheme.FONT_H2);
        titleHead.setForeground(AppTheme.NAVY_DARK);
        titleHead.setAlignmentX(LEFT_ALIGNMENT);

        JTextField titleField = UiUtils.createTextField(25);
        JTextField subjectField = UiUtils.createTextField(25);
        JTextField durationField = UiUtils.createTextField(8);
        JTextField totalMarksField = UiUtils.createTextField(8);
        JTextField passingField = UiUtils.createTextField(8);
        JTextArea descArea = UiUtils.createTextArea(4, 25);
        JCheckBox publishCheck = new JCheckBox("Activate / Publish exam (visible to students)");
        publishCheck.setFont(AppTheme.FONT_BODY);
        publishCheck.setOpaque(false);

        JCheckBox multipleAttemptsCheck = new JCheckBox("Allow multiple attempts (uncheck for Single Attempt Only)");
        multipleAttemptsCheck.setFont(AppTheme.FONT_BODY);
        multipleAttemptsCheck.setOpaque(false);

        if (existingExam != null) {
            titleField.setText(existingExam.getTitle());
            subjectField.setText(existingExam.getSubject());
            durationField.setText(String.valueOf(existingExam.getDurationMinutes()));
            totalMarksField.setText(String.valueOf(existingExam.getTotalMarks()));
            passingField.setText(String.valueOf(existingExam.getPassingMarks()));
            descArea.setText(existingExam.getDescription());
            publishCheck.setSelected(existingExam.isPublished());
            multipleAttemptsCheck.setSelected(existingExam.isAllowMultipleAttempts());
        } else {
            durationField.setText("15");
            totalMarksField.setText("50");
            passingField.setText("20");
            publishCheck.setEnabled(false);
            publishCheck.setToolTipText("Add questions first, then activate from Manage Exams.");
            multipleAttemptsCheck.setSelected(true);
        }

        titleField.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        subjectField.setMaximumSize(new Dimension(Integer.MAX_VALUE, 38));
        titleField.setAlignmentX(LEFT_ALIGNMENT);
        subjectField.setAlignmentX(LEFT_ALIGNMENT);

        JPanel threeCol = new JPanel(new GridLayout(1, 3, 12, 0));
        threeCol.setOpaque(false);
        threeCol.setMaximumSize(new Dimension(Integer.MAX_VALUE, 64));
        threeCol.setAlignmentX(LEFT_ALIGNMENT);

        JPanel durCol = new JPanel();
        durCol.setOpaque(false);
        durCol.setLayout(new BoxLayout(durCol, BoxLayout.Y_AXIS));
        durCol.add(UiUtils.createFieldLabel("Duration (mins)"));
        durCol.add(Box.createVerticalStrut(4));
        durCol.add(durationField);

        JPanel totalCol = new JPanel();
        totalCol.setOpaque(false);
        totalCol.setLayout(new BoxLayout(totalCol, BoxLayout.Y_AXIS));
        totalCol.add(UiUtils.createFieldLabel("Total Marks"));
        totalCol.add(Box.createVerticalStrut(4));
        totalCol.add(totalMarksField);

        JPanel passCol = new JPanel();
        passCol.setOpaque(false);
        passCol.setLayout(new BoxLayout(passCol, BoxLayout.Y_AXIS));
        passCol.add(UiUtils.createFieldLabel("Passing Marks"));
        passCol.add(Box.createVerticalStrut(4));
        passCol.add(passingField);

        threeCol.add(durCol);
        threeCol.add(totalCol);
        threeCol.add(passCol);

        JScrollPane descScroll = new JScrollPane(descArea);
        descScroll.setBorder(BorderFactory.createLineBorder(AppTheme.BORDER_SUBTLE, 1));
        descScroll.setAlignmentX(LEFT_ALIGNMENT);
        descScroll.setMaximumSize(new Dimension(Integer.MAX_VALUE, 96));

        form.add(titleHead);
        form.add(Box.createVerticalStrut(14));
        form.add(UiUtils.createFieldLabel("Exam Title"));
        form.add(Box.createVerticalStrut(4));
        form.add(titleField);
        form.add(Box.createVerticalStrut(12));
        form.add(UiUtils.createFieldLabel("Subject / Category"));
        form.add(Box.createVerticalStrut(4));
        form.add(subjectField);
        form.add(Box.createVerticalStrut(12));
        form.add(threeCol);
        form.add(Box.createVerticalStrut(4));
        JLabel marksHint = new JLabel("Note: Total marks automatically sync with question marks when questions are edited.");
        marksHint.setFont(AppTheme.FONT_SMALL);
        marksHint.setForeground(AppTheme.TEXT_MUTED);
        marksHint.setAlignmentX(LEFT_ALIGNMENT);
        form.add(marksHint);
        form.add(Box.createVerticalStrut(10));
        form.add(UiUtils.createFieldLabel("Description (optional)"));
        form.add(Box.createVerticalStrut(4));
        form.add(descScroll);
        form.add(Box.createVerticalStrut(10));
        form.add(multipleAttemptsCheck);
        form.add(Box.createVerticalStrut(6));
        form.add(publishCheck);
        if (existingExam == null) {
            JLabel draftHint = new JLabel("New exams start as Inactive (Draft). Add questions, then activate.");
            draftHint.setFont(AppTheme.FONT_SMALL);
            draftHint.setForeground(AppTheme.TEXT_MUTED);
            draftHint.setAlignmentX(LEFT_ALIGNMENT);
            form.add(Box.createVerticalStrut(4));
            form.add(draftHint);
        }

        add(form, BorderLayout.CENTER);

        JPanel footer = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 12));
        footer.setBackground(AppTheme.BG_CANVAS);
        RoundedButton cancelBtn = new RoundedButton("Cancel", RoundedButton.Variant.OUTLINE);
        cancelBtn.addActionListener(e -> dispose());

        RoundedButton saveBtn = new RoundedButton(
                existingExam == null ? "Create Exam" : "Save Changes", RoundedButton.Variant.PRIMARY);
        saveBtn.addActionListener(e -> {
            try {
                int duration = ValidationService.parsePositiveInt(durationField.getText(), "Duration", 1, 300);
                int totalMarks = ValidationService.parsePositiveInt(totalMarksField.getText(), "Total Marks", 0, 10000);
                int passing = ValidationService.parsePositiveInt(passingField.getText(), "Passing Marks", 0, 10000);
                if (existingExam == null) {
                    examService.createExam(
                            titleField.getText(),
                            subjectField.getText(),
                            descArea.getText(),
                            duration,
                            totalMarks,
                            passing,
                            false,
                            multipleAttemptsCheck.isSelected(),
                            currentUser.getId()
                    );
                } else {
                    examService.updateExam(
                            existingExam,
                            titleField.getText(),
                            subjectField.getText(),
                            descArea.getText(),
                            duration,
                            totalMarks,
                            passing,
                            publishCheck.isSelected(),
                            multipleAttemptsCheck.isSelected()
                    );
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
