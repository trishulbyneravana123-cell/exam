package com.onlineexam.ui.student;

import com.onlineexam.model.Exam;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JCheckBox;
import javax.swing.JDialog;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.awt.Window;

/**
 * Displays examination instructions, metadata, and requires explicit confirmation before starting.
 */
public class ExamInstructionsDialog extends JDialog {
    private boolean confirmedToStart = false;

    public ExamInstructionsDialog(Window owner, Exam exam, int questionCount) {
        super(owner, "Examination Instructions — " + exam.getTitle(), ModalityType.APPLICATION_MODAL);
        setSize(580, 520);
        setResizable(false);
        setLocationRelativeTo(owner);
        setLayout(new BorderLayout());
        getContentPane().setBackground(AppTheme.BG_CANVAS);

        // Top Navy Banner
        JPanel banner = new JPanel();
        banner.setBackground(AppTheme.NAVY_DARK);
        banner.setLayout(new BoxLayout(banner, BoxLayout.Y_AXIS));
        banner.setBorder(new EmptyBorder(18, 24, 18, 24));

        JLabel subPill = new JLabel(exam.getSubject().toUpperCase());
        subPill.setFont(AppTheme.FONT_SMALL_BOLD);
        subPill.setForeground(AppTheme.BLUE_SKY);

        JLabel titleLbl = new JLabel(exam.getTitle());
        titleLbl.setFont(AppTheme.FONT_H1);
        titleLbl.setForeground(Color.WHITE);

        banner.add(subPill);
        banner.add(Box.createVerticalStrut(4));
        banner.add(titleLbl);
        add(banner, BorderLayout.NORTH);

        // Center Content
        JPanel center = new JPanel();
        center.setOpaque(false);
        center.setLayout(new BoxLayout(center, BoxLayout.Y_AXIS));
        center.setBorder(new EmptyBorder(18, 24, 16, 24));

        JPanel summaryGrid = new JPanel(new GridLayout(2, 2, 12, 10));
        summaryGrid.setOpaque(false);
        summaryGrid.setAlignmentX(LEFT_ALIGNMENT);
        summaryGrid.setMaximumSize(new Dimension(Integer.MAX_VALUE, 100));

        summaryGrid.add(createSpecPill(AppIcons.Kind.CLOCK, "Duration", exam.getDurationMinutes() + " Minutes"));
        summaryGrid.add(createSpecPill(AppIcons.Kind.QUESTIONS, "Questions", questionCount + " Multiple-Choice"));
        summaryGrid.add(createSpecPill(AppIcons.Kind.CHECK_CIRCLE, "Marks & Pass",
                exam.getTotalMarks() + " Total (Pass: " + exam.getPassingMarks() + ")"));
        summaryGrid.add(createSpecPill(AppIcons.Kind.LOCK, "Attempt Policy",
                exam.isAllowMultipleAttempts() ? "Multiple Attempts Allowed" : "Single Attempt Only"));

        RoundedPanel rulesCard = new RoundedPanel(12, Color.WHITE, AppTheme.BORDER_SUBTLE);
        rulesCard.setLayout(new BoxLayout(rulesCard, BoxLayout.Y_AXIS));
        rulesCard.setBorder(new EmptyBorder(16, 18, 16, 18));
        rulesCard.setAlignmentX(LEFT_ALIGNMENT);

        JLabel rulesTitle = new JLabel("Examination Rules & Instructions");
        rulesTitle.setFont(AppTheme.FONT_H3);
        rulesTitle.setForeground(AppTheme.NAVY_DARK);
        rulesTitle.setAlignmentX(LEFT_ALIGNMENT);

        JLabel rulesBody = new JLabel("<html><body style='width:470px'>"
                + "<ul style='margin-left:14px; margin-top:6px; margin-bottom:2px'>"
                + "<li>The <b>countdown timer</b> begins immediately when you start the exam.</li>"
                + "<li>Each question has four options (A, B, C, D). You can navigate freely, clear answers, or mark questions for review.</li>"
                + "<li>When the timer reaches <b>00:00</b>, your exam will be <b>automatically submitted</b> and graded.</li>"
                + "<li>Do not close the exam window prematurely unless you intend to submit your current progress.</li>"
                + "<li>" + (exam.isAllowMultipleAttempts()
                        ? "You may retake this examination multiple times."
                        : "<b>Important:</b> Only <b>one attempt</b> is permitted for this examination.") + "</li>"
                + "</ul></body></html>");
        rulesBody.setFont(AppTheme.FONT_BODY);
        rulesBody.setForeground(AppTheme.TEXT_SECONDARY);
        rulesBody.setAlignmentX(LEFT_ALIGNMENT);

        rulesCard.add(rulesTitle);
        rulesCard.add(rulesBody);

        JCheckBox ackCheck = new JCheckBox("I have read and agree to follow all examination instructions.");
        ackCheck.setFont(AppTheme.FONT_BODY_BOLD);
        ackCheck.setForeground(AppTheme.NAVY_PRIMARY);
        ackCheck.setOpaque(false);
        ackCheck.setAlignmentX(LEFT_ALIGNMENT);

        center.add(summaryGrid);
        center.add(Box.createVerticalStrut(14));
        center.add(rulesCard);
        center.add(Box.createVerticalStrut(14));
        center.add(ackCheck);
        add(center, BorderLayout.CENTER);

        // Footer Actions
        JPanel footer = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 12));
        footer.setBackground(Color.WHITE);

        RoundedButton cancelBtn = new RoundedButton("Cancel", RoundedButton.Variant.OUTLINE);
        cancelBtn.addActionListener(e -> dispose());

        RoundedButton startBtn = new RoundedButton(
                "Confirm & Start Exam", AppIcons.of(AppIcons.Kind.PLAY, 14, Color.WHITE), RoundedButton.Variant.PRIMARY);
        startBtn.addActionListener(e -> {
            if (!ackCheck.isSelected()) {
                UiUtils.showError(this, "Please confirm that you have read the examination instructions before starting.");
                return;
            }
            if (UiUtils.showConfirm(this, "Final Confirmation",
                    "Start '" + exam.getTitle() + "' now?\nThe " + exam.getDurationMinutes()
                            + "-minute timer will begin immediately.")) {
                confirmedToStart = true;
                dispose();
            }
        });

        footer.add(cancelBtn);
        footer.add(startBtn);
        add(footer, BorderLayout.SOUTH);
    }

    private JPanel createSpecPill(AppIcons.Kind iconKind, String label, String value) {
        RoundedPanel p = new RoundedPanel(10, Color.WHITE, AppTheme.BORDER_SUBTLE);
        p.setLayout(new BorderLayout(10, 0));
        p.setBorder(new EmptyBorder(8, 12, 8, 12));

        RoundedPanel iconBox = new RoundedPanel(8, AppTheme.LIGHT_BLUE_BG, null);
        iconBox.setPreferredSize(new Dimension(30, 30));
        iconBox.setLayout(new BorderLayout());
        iconBox.add(new JLabel(AppIcons.of(iconKind, 15, AppTheme.NAVY_PRIMARY), JLabel.CENTER), BorderLayout.CENTER);

        JPanel stack = new JPanel();
        stack.setOpaque(false);
        stack.setLayout(new BoxLayout(stack, BoxLayout.Y_AXIS));
        JLabel l = new JLabel(label.toUpperCase());
        l.setFont(AppTheme.FONT_SMALL_BOLD);
        l.setForeground(AppTheme.TEXT_MUTED);
        JLabel v = new JLabel(value);
        v.setFont(AppTheme.FONT_BODY_BOLD);
        v.setForeground(AppTheme.NAVY_PRIMARY);
        stack.add(l);
        stack.add(v);

        p.add(iconBox, BorderLayout.WEST);
        p.add(stack, BorderLayout.CENTER);
        return p;
    }

    public boolean isConfirmedToStart() {
        return confirmedToStart;
    }
}
