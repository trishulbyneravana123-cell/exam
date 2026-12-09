package com.onlineexam.ui.shared;

import com.onlineexam.model.ExamResult;
import com.onlineexam.model.Question;
import com.onlineexam.model.Role;
import com.onlineexam.model.StudentAnswer;
import com.onlineexam.service.ResultService;
import com.onlineexam.service.SessionManager;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JDialog;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.Window;
import java.util.List;

/**
 * Displays a detailed score summary and question-by-question answer review for an exam attempt.
 */
public class ResultDetailDialog extends JDialog {

    public ResultDetailDialog(Window owner, ExamResult result, ResultService resultService) {
        super(owner, "Exam Result Breakdown — " + result.getExamTitle(), ModalityType.APPLICATION_MODAL);
        setSize(820, 650);
        setMinimumSize(new Dimension(700, 520));
        setLocationRelativeTo(owner);
        setLayout(new BorderLayout());
        getContentPane().setBackground(AppTheme.BG_CANVAS);

        // Top Summary Banner
        RoundedPanel headerCard = new RoundedPanel(14, AppTheme.NAVY_DARK, AppTheme.NAVY_PRIMARY);
        headerCard.setLayout(new BorderLayout(16, 12));
        headerCard.setBorder(new EmptyBorder(20, 24, 20, 24));

        JPanel titleCol = new JPanel();
        titleCol.setOpaque(false);
        titleCol.setLayout(new BoxLayout(titleCol, BoxLayout.Y_AXIS));

        JLabel titleLbl = new JLabel(result.getExamTitle());
        titleLbl.setFont(AppTheme.FONT_H1);
        titleLbl.setForeground(Color.WHITE);

        JLabel metaLbl = new JLabel(String.format("Student: %s (%s)   •   Subject: %s   •   Time: %s",
                result.getStudentName(), result.getStudentUsername(),
                result.getSubject(), result.getFormattedTimeTaken()));
        metaLbl.setFont(AppTheme.FONT_BODY);
        metaLbl.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);

        titleCol.add(titleLbl);
        titleCol.add(Box.createVerticalStrut(4));
        titleCol.add(metaLbl);

        JPanel scoreCol = new JPanel();
        scoreCol.setOpaque(false);
        scoreCol.setLayout(new BoxLayout(scoreCol, BoxLayout.Y_AXIS));

        JLabel scoreLbl = new JLabel(String.format("%d / %d  (%.1f%%)",
                result.getScore(), result.getTotalMarks(), result.getPercentage()));
        scoreLbl.setFont(AppTheme.FONT_H1);
        scoreLbl.setForeground(Color.WHITE);

        JLabel statusPill = new JLabel(result.isPassed() ? "  PASSED  " : "  FAILED  ");
        statusPill.setFont(AppTheme.FONT_SMALL_BOLD);
        statusPill.setOpaque(true);
        statusPill.setBackground(result.isPassed() ? AppTheme.SUCCESS_BG : AppTheme.DANGER_BG);
        statusPill.setForeground(result.isPassed() ? AppTheme.SUCCESS_TEXT : AppTheme.DANGER_TEXT);
        statusPill.setBorder(new EmptyBorder(4, 10, 4, 10));

        scoreCol.add(scoreLbl);
        scoreCol.add(Box.createVerticalStrut(6));
        scoreCol.add(statusPill);

        headerCard.add(titleCol, BorderLayout.CENTER);
        headerCard.add(scoreCol, BorderLayout.EAST);

        JPanel statsRow = new JPanel(new FlowLayout(FlowLayout.LEFT, 12, 4));
        statsRow.setOpaque(false);
        statsRow.add(createMiniStat(AppIcons.Kind.CHECK_CIRCLE, "Correct: " + result.getCorrectCount(),
                AppTheme.SUCCESS_BG, AppTheme.SUCCESS_TEXT));
        statsRow.add(createMiniStat(AppIcons.Kind.ERROR_CIRCLE, "Wrong: " + result.getWrongCount(),
                AppTheme.DANGER_BG, AppTheme.DANGER_TEXT));
        statsRow.add(createMiniStat(AppIcons.Kind.ALERT_TRIANGLE, "Unanswered: " + result.getUnansweredCount(),
                AppTheme.WARNING_BG, AppTheme.WARNING_TEXT));
        statsRow.add(createMiniStat(AppIcons.Kind.CLOCK, "Submitted: " + UiUtils.formatDateTime(result.getSubmittedAt()),
                AppTheme.LIGHT_BLUE_BG, AppTheme.NAVY_PRIMARY));

        JPanel topWrapper = new JPanel(new BorderLayout(0, 12));
        topWrapper.setOpaque(false);
        topWrapper.setBorder(new EmptyBorder(16, 20, 8, 20));
        topWrapper.add(headerCard, BorderLayout.CENTER);
        topWrapper.add(statsRow, BorderLayout.SOUTH);
        add(topWrapper, BorderLayout.NORTH);

        // Question-by-Question Review List
        JPanel listPanel = new JPanel();
        listPanel.setOpaque(false);
        listPanel.setLayout(new BoxLayout(listPanel, BoxLayout.Y_AXIS));
        listPanel.setBorder(new EmptyBorder(8, 20, 16, 20));

        try {
            SessionManager session = SessionManager.getInstance();
            List<StudentAnswer> answers = (session.isAuthenticated() && session.hasRole(Role.STUDENT))
                    ? resultService.getAnswersForStudentResult(result.getId(), session.requireAuthenticatedUser().getId())
                    : resultService.getAnswersForResult(result.getId());
            if (answers.isEmpty()) {
                JLabel empty = new JLabel("No per-question answer breakdown recorded for this attempt.");
                empty.setFont(AppTheme.FONT_BODY);
                empty.setForeground(AppTheme.TEXT_SECONDARY);
                listPanel.add(empty);
            } else {
                int index = 1;
                for (StudentAnswer ans : answers) {
                    listPanel.add(createQuestionReviewCard(index++, ans));
                    listPanel.add(Box.createVerticalStrut(12));
                }
            }
        } catch (Exception ex) {
            UiUtils.showError(this, "Could not load answer breakdown: " + ex.getMessage());
        }

        JScrollPane scroll = new JScrollPane(listPanel);
        scroll.setBorder(null);
        scroll.getViewport().setBackground(AppTheme.BG_CANVAS);
        scroll.getVerticalScrollBar().setUnitIncrement(16);
        add(scroll, BorderLayout.CENTER);

        JPanel bottomBar = new JPanel(new FlowLayout(FlowLayout.RIGHT, 20, 12));
        bottomBar.setBackground(Color.WHITE);
        RoundedButton closeBtn = new RoundedButton("Close", RoundedButton.Variant.PRIMARY);
        closeBtn.addActionListener(e -> dispose());
        bottomBar.add(closeBtn);
        add(bottomBar, BorderLayout.SOUTH);
    }

    private JLabel createMiniStat(AppIcons.Kind iconKind, String text, Color bg, Color fg) {
        JLabel lbl = new JLabel(text, AppIcons.of(iconKind, 14, fg), JLabel.LEFT);
        lbl.setIconTextGap(6);
        lbl.setFont(AppTheme.FONT_SMALL_BOLD);
        lbl.setOpaque(true);
        lbl.setBackground(bg);
        lbl.setForeground(fg);
        lbl.setBorder(new EmptyBorder(6, 12, 6, 12));
        return lbl;
    }

    private JPanel createQuestionReviewCard(int index, StudentAnswer ans) {
        Question q = ans.getQuestion();
        Color border = ans.isCorrect() ? new Color(134, 239, 172) : new Color(252, 165, 165);
        RoundedPanel card = new RoundedPanel(12, Color.WHITE, border);
        card.setLayout(new BoxLayout(card, BoxLayout.Y_AXIS));
        card.setBorder(new EmptyBorder(14, 18, 14, 18));
        card.setAlignmentX(LEFT_ALIGNMENT);

        JPanel topRow = new JPanel(new BorderLayout());
        topRow.setOpaque(false);
        JLabel qNum = new JLabel("Question " + index + "  •  " + q.getMarks() + " marks");
        qNum.setFont(AppTheme.FONT_SMALL_BOLD);
        qNum.setForeground(AppTheme.NAVY_PRIMARY);

        JLabel verdict = new JLabel(ans.isCorrect() ? "  CORRECT  "
                : (ans.getSelectedOption() == null ? "  UNANSWERED  " : "  INCORRECT  "));
        verdict.setFont(AppTheme.FONT_SMALL_BOLD);
        verdict.setOpaque(true);
        verdict.setBackground(ans.isCorrect() ? AppTheme.SUCCESS_BG : AppTheme.DANGER_BG);
        verdict.setForeground(ans.isCorrect() ? AppTheme.SUCCESS_TEXT : AppTheme.DANGER_TEXT);
        verdict.setBorder(new EmptyBorder(3, 8, 3, 8));

        topRow.add(qNum, BorderLayout.WEST);
        topRow.add(verdict, BorderLayout.EAST);

        JLabel qText = new JLabel("<html><body style='width:680px'>" + escapeHtml(q.getQuestionText()) + "</body></html>");
        qText.setFont(AppTheme.FONT_BODY_BOLD);
        qText.setForeground(AppTheme.TEXT_PRIMARY);

        String selectedDesc = ans.getSelectedOption() == null
                ? "None selected"
                : ans.getSelectedOption() + ". " + q.getOptionText(ans.getSelectedOption());
        String correctDesc = q.getCorrectOption() + ". " + q.getOptionText(q.getCorrectOption());

        JLabel yourAns = new JLabel("<html><body style='width:680px'><b>Your Answer:</b> " + escapeHtml(selectedDesc) + "</body></html>");
        yourAns.setFont(AppTheme.FONT_BODY);
        yourAns.setForeground(ans.isCorrect() ? AppTheme.SUCCESS_TEXT : AppTheme.DANGER_TEXT);

        JLabel rightAns = new JLabel("<html><body style='width:680px'><b>Correct Answer:</b> " + escapeHtml(correctDesc) + "</body></html>");
        rightAns.setFont(AppTheme.FONT_BODY);
        rightAns.setForeground(AppTheme.SUCCESS_TEXT);

        card.add(topRow);
        card.add(Box.createVerticalStrut(6));
        card.add(qText);
        card.add(Box.createVerticalStrut(8));
        card.add(yourAns);
        card.add(Box.createVerticalStrut(3));
        card.add(rightAns);

        if (q.getExplanation() != null && !q.getExplanation().isBlank()) {
            JLabel exp = new JLabel("<html><body style='width:680px'><b>Explanation:</b> "
                    + escapeHtml(q.getExplanation()) + "</body></html>");
            exp.setFont(AppTheme.FONT_SMALL);
            exp.setForeground(AppTheme.TEXT_SECONDARY);
            card.add(Box.createVerticalStrut(6));
            card.add(exp);
        }

        return card;
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
