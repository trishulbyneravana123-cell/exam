package com.onlineexam.ui.student;

import com.onlineexam.model.Exam;
import com.onlineexam.model.ExamResult;
import com.onlineexam.model.Question;
import com.onlineexam.model.User;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.shared.ResultDetailDialog;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.ButtonGroup;
import javax.swing.JButton;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JProgressBar;
import javax.swing.JRadioButton;
import javax.swing.JScrollPane;
import javax.swing.SwingConstants;
import javax.swing.Timer;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Cursor;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.awt.Window;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.awt.event.WindowAdapter;
import java.awt.event.WindowEvent;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Interactive timed examination window with live countdown timer, question palette, and auto-submit.
 */
public class ExamSessionFrame extends JFrame {
    private final Window parentWindow;
    private final Exam exam;
    private final User student;
    private final List<Question> questions;
    private final ResultService resultService;
    private final Runnable onExamCompleted;

    private final Map<Integer, String> selectedAnswers = new HashMap<>();
    private final Set<Integer> markedForReview = new HashSet<>();
    private int currentIndex = 0;

    private final int totalDurationSeconds;
    private int remainingSeconds;
    private final Timer countdownTimer;
    private final boolean showDialogsOnSubmit;
    private boolean submitted = false;

    private final JLabel timerLabel = new JLabel();
    private final JLabel progressLabel = new JLabel();
    private final JProgressBar progressBar = new JProgressBar();

    private final JLabel qBadgeLabel = new JLabel();
    private final JLabel qMarksLabel = new JLabel();
    private final JLabel qPromptLabel = new JLabel();

    private final ButtonGroup optionGroup = new ButtonGroup();
    private final JRadioButton[] optionRadios = new JRadioButton[4];
    private final RoundedPanel[] optionCards = new RoundedPanel[4];
    private final String[] optionKeys = {"A", "B", "C", "D"};

    private final JButton[] paletteButtons;
    private final RoundedButton prevBtn;
    private final RoundedButton nextBtn;
    private final RoundedButton clearBtn;
    private final RoundedButton reviewBtn;
    private final RoundedButton submitBtn;

    public ExamSessionFrame(Window parentWindow, Exam exam, User student,
                            List<Question> questions, ResultService resultService,
                            Runnable onExamCompleted) {
        this(parentWindow, exam, student, questions, resultService, onExamCompleted,
                exam.getDurationMinutes() * 60, true);
    }

    public ExamSessionFrame(Window parentWindow, Exam exam, User student,
                            List<Question> questions, ResultService resultService,
                            Runnable onExamCompleted, int initialDurationSeconds,
                            boolean showDialogsOnSubmit) {
        super("Exam in Progress — " + exam.getTitle());
        this.parentWindow = parentWindow;
        this.exam = exam;
        this.student = student;
        this.questions = questions;
        this.resultService = resultService;
        this.onExamCompleted = onExamCompleted;
        this.totalDurationSeconds = Math.max(1, initialDurationSeconds);
        this.remainingSeconds = this.totalDurationSeconds;
        this.showDialogsOnSubmit = showDialogsOnSubmit;
        this.paletteButtons = new JButton[questions.size()];

        setDefaultCloseOperation(JFrame.DO_NOTHING_ON_CLOSE);
        setMinimumSize(new Dimension(1020, 680));
        setSize(1120, 740);
        setLocationRelativeTo(parentWindow);
        setLayout(new BorderLayout());
        getContentPane().setBackground(AppTheme.BG_CANVAS);

        addWindowListener(new WindowAdapter() {
            @Override
            public void windowClosing(WindowEvent e) {
                attemptExitOrSubmit();
            }
        });

        // Top Navy Header with Timer
        JPanel topBar = new JPanel(new BorderLayout(20, 0));
        topBar.setBackground(AppTheme.NAVY_DARK);
        topBar.setBorder(new EmptyBorder(14, 24, 14, 24));

        JPanel examInfo = new JPanel();
        examInfo.setOpaque(false);
        examInfo.setLayout(new BoxLayout(examInfo, BoxLayout.Y_AXIS));
        JLabel titleLbl = new JLabel(exam.getTitle());
        titleLbl.setFont(AppTheme.FONT_H2);
        titleLbl.setForeground(Color.WHITE);
        JLabel subLbl = new JLabel(exam.getSubject() + "   •   Candidate: " + student.getFullName());
        subLbl.setFont(AppTheme.FONT_SMALL);
        subLbl.setForeground(AppTheme.TEXT_ON_NAVY_MUTED);
        examInfo.add(titleLbl);
        examInfo.add(Box.createVerticalStrut(2));
        examInfo.add(subLbl);

        RoundedPanel timerPill = new RoundedPanel(10, new Color(18, 44, 86), new Color(59, 130, 246));
        timerPill.setLayout(new FlowLayout(FlowLayout.CENTER, 10, 7));
        JLabel clockIcon = new JLabel(AppIcons.of(AppIcons.Kind.CLOCK, 16, AppTheme.BLUE_SKY));
        JLabel clockTxt = new JLabel("TIME REMAINING");
        clockTxt.setFont(AppTheme.FONT_SMALL_BOLD);
        clockTxt.setForeground(AppTheme.BLUE_SKY);
        timerLabel.setFont(AppTheme.FONT_MONO);
        timerLabel.setForeground(Color.WHITE);
        timerPill.add(clockIcon);
        timerPill.add(clockTxt);
        timerPill.add(timerLabel);

        topBar.add(examInfo, BorderLayout.CENTER);
        topBar.add(timerPill, BorderLayout.EAST);
        add(topBar, BorderLayout.NORTH);

        // Center Question Area
        JPanel centerArea = new JPanel(new BorderLayout(0, 16));
        centerArea.setBackground(AppTheme.BG_CANVAS);
        centerArea.setBorder(new EmptyBorder(22, 26, 20, 18));

        RoundedPanel questionCard = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        questionCard.setLayout(new BorderLayout(0, 16));
        questionCard.setBorder(new EmptyBorder(22, 26, 22, 26));

        JPanel qHeader = new JPanel(new BorderLayout());
        qHeader.setOpaque(false);
        qBadgeLabel.setFont(AppTheme.FONT_BODY_BOLD);
        qBadgeLabel.setForeground(AppTheme.NAVY_PRIMARY);

        qMarksLabel.setFont(AppTheme.FONT_SMALL_BOLD);
        qMarksLabel.setOpaque(true);
        qMarksLabel.setBackground(AppTheme.LIGHT_BLUE_BG);
        qMarksLabel.setForeground(AppTheme.NAVY_PRIMARY);
        qMarksLabel.setBorder(new EmptyBorder(5, 12, 5, 12));

        qHeader.add(qBadgeLabel, BorderLayout.WEST);
        qHeader.add(qMarksLabel, BorderLayout.EAST);

        qPromptLabel.setFont(AppTheme.FONT_H2);
        qPromptLabel.setForeground(AppTheme.TEXT_PRIMARY);

        JPanel qTopStack = new JPanel();
        qTopStack.setOpaque(false);
        qTopStack.setLayout(new BoxLayout(qTopStack, BoxLayout.Y_AXIS));
        qHeader.setAlignmentX(LEFT_ALIGNMENT);
        qPromptLabel.setAlignmentX(LEFT_ALIGNMENT);
        qTopStack.add(qHeader);
        qTopStack.add(Box.createVerticalStrut(14));
        qTopStack.add(qPromptLabel);

        JPanel optionsPanel = new JPanel(new GridLayout(4, 1, 0, 12));
        optionsPanel.setOpaque(false);
        for (int i = 0; i < 4; i++) {
            final int idx = i;
            RoundedPanel optCard = new RoundedPanel(10, Color.WHITE, AppTheme.BORDER_SUBTLE);
            optCard.setLayout(new BorderLayout(10, 0));
            optCard.setBorder(new EmptyBorder(10, 14, 10, 14));
            optCard.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));

            JRadioButton rb = new JRadioButton();
            rb.setFont(AppTheme.FONT_BODY);
            rb.setForeground(AppTheme.TEXT_PRIMARY);
            rb.setOpaque(false);
            rb.setFocusPainted(false);
            rb.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
            rb.addActionListener(e -> selectOption(optionKeys[idx]));

            optCard.addMouseListener(new MouseAdapter() {
                @Override
                public void mouseClicked(MouseEvent e) {
                    if (submitted) return;
                    rb.setSelected(true);
                    selectOption(optionKeys[idx]);
                }
            });

            optionGroup.add(rb);
            optionRadios[i] = rb;
            optionCards[i] = optCard;
            optCard.add(rb, BorderLayout.CENTER);
            optionsPanel.add(optCard);
        }

        questionCard.add(qTopStack, BorderLayout.NORTH);
        questionCard.add(optionsPanel, BorderLayout.CENTER);

        // Bottom Navigation Controls
        JPanel navFooter = new JPanel(new BorderLayout());
        navFooter.setOpaque(false);

        JPanel leftBtns = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 0));
        leftBtns.setOpaque(false);
        prevBtn = new RoundedButton("Previous", RoundedButton.Variant.OUTLINE);
        prevBtn.addActionListener(e -> goToQuestion(currentIndex - 1));

        clearBtn = new RoundedButton("Clear Choice", RoundedButton.Variant.OUTLINE);
        clearBtn.addActionListener(e -> clearCurrentChoice());

        reviewBtn = new RoundedButton("Mark for Review", RoundedButton.Variant.SOFT_BLUE);
        reviewBtn.addActionListener(e -> toggleMarkForReview());

        leftBtns.add(prevBtn);
        leftBtns.add(clearBtn);
        leftBtns.add(reviewBtn);

        JPanel rightBtns = new JPanel(new FlowLayout(FlowLayout.RIGHT, 10, 0));
        rightBtns.setOpaque(false);
        nextBtn = new RoundedButton("Next Question", RoundedButton.Variant.PRIMARY);
        nextBtn.addActionListener(e -> goToQuestion(currentIndex + 1));

        submitBtn = new RoundedButton(
                "Submit Examination", AppIcons.of(AppIcons.Kind.CHECK_CIRCLE, 15, Color.WHITE), RoundedButton.Variant.SUCCESS);
        submitBtn.addActionListener(e -> confirmAndSubmit());

        rightBtns.add(nextBtn);
        rightBtns.add(submitBtn);

        navFooter.add(leftBtns, BorderLayout.WEST);
        navFooter.add(rightBtns, BorderLayout.EAST);

        centerArea.add(questionCard, BorderLayout.CENTER);
        centerArea.add(navFooter, BorderLayout.SOUTH);
        add(centerArea, BorderLayout.CENTER);

        // Right Sidebar: Question Navigator Palette
        JPanel rightSidebar = new JPanel(new BorderLayout(0, 14));
        rightSidebar.setBackground(Color.WHITE);
        rightSidebar.setPreferredSize(new Dimension(280, 0));
        rightSidebar.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createMatteBorder(0, 1, 0, 0, AppTheme.BORDER_SUBTLE),
                new EmptyBorder(20, 20, 20, 20)
        ));

        JPanel progressBox = new JPanel();
        progressBox.setOpaque(false);
        progressBox.setLayout(new BoxLayout(progressBox, BoxLayout.Y_AXIS));
        JLabel navTitle = new JLabel("Question Navigator");
        navTitle.setFont(AppTheme.FONT_H3);
        navTitle.setForeground(AppTheme.NAVY_DARK);
        progressLabel.setFont(AppTheme.FONT_SMALL_BOLD);
        progressLabel.setForeground(AppTheme.TEXT_SECONDARY);
        progressBar.setMaximum(questions.size());
        progressBar.setForeground(AppTheme.BLUE_ACCENT);
        progressBar.setBackground(AppTheme.LIGHT_BLUE_BG);

        progressBox.add(navTitle);
        progressBox.add(Box.createVerticalStrut(6));
        progressBox.add(progressLabel);
        progressBox.add(Box.createVerticalStrut(6));
        progressBox.add(progressBar);

        JPanel gridContainer = new JPanel(new BorderLayout());
        gridContainer.setOpaque(false);
        JPanel paletteGrid = new JPanel(new GridLayout(0, 4, 8, 8));
        paletteGrid.setOpaque(false);

        for (int i = 0; i < questions.size(); i++) {
            final int qIdx = i;
            JButton btn = new JButton(String.valueOf(i + 1));
            btn.setFont(AppTheme.FONT_BODY_BOLD);
            btn.setOpaque(true);
            btn.setFocusPainted(false);
            btn.setPreferredSize(new Dimension(48, 40));
            btn.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
            btn.addActionListener(e -> goToQuestion(qIdx));
            paletteButtons[i] = btn;
            paletteGrid.add(btn);
        }
        gridContainer.add(paletteGrid, BorderLayout.NORTH);
        JScrollPane paletteScroll = new JScrollPane(gridContainer);
        paletteScroll.setBorder(null);
        paletteScroll.getViewport().setBackground(Color.WHITE);
        paletteScroll.getVerticalScrollBar().setUnitIncrement(12);

        JPanel legend = new JPanel();
        legend.setOpaque(false);
        legend.setLayout(new BoxLayout(legend, BoxLayout.Y_AXIS));
        legend.add(createLegendItem("Current Question", AppTheme.NAVY_PRIMARY, Color.WHITE));
        legend.add(Box.createVerticalStrut(6));
        legend.add(createLegendItem("Answered", AppTheme.LIGHT_BLUE_BG, AppTheme.NAVY_PRIMARY));
        legend.add(Box.createVerticalStrut(6));
        legend.add(createLegendItem("Marked for Review", AppTheme.WARNING_BG, AppTheme.WARNING_TEXT));
        legend.add(Box.createVerticalStrut(6));
        legend.add(createLegendItem("Not Answered", Color.WHITE, AppTheme.TEXT_SECONDARY));

        rightSidebar.add(progressBox, BorderLayout.NORTH);
        rightSidebar.add(paletteScroll, BorderLayout.CENTER);
        rightSidebar.add(legend, BorderLayout.SOUTH);
        add(rightSidebar, BorderLayout.EAST);

        updateTimerDisplay();
        renderCurrentQuestion();

        countdownTimer = new Timer(1000, e -> onTimerTick());
        countdownTimer.start();
    }

    private JPanel createLegendItem(String text, Color swatchBg, Color swatchFg) {
        JPanel row = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 0));
        row.setOpaque(false);
        JLabel swatch = new JLabel("1", SwingConstants.CENTER);
        swatch.setFont(AppTheme.FONT_SMALL_BOLD);
        swatch.setPreferredSize(new Dimension(24, 22));
        swatch.setOpaque(true);
        swatch.setBackground(swatchBg);
        swatch.setForeground(swatchFg);
        swatch.setBorder(BorderFactory.createLineBorder(AppTheme.BORDER_SUBTLE));
        JLabel lbl = new JLabel(text);
        lbl.setFont(AppTheme.FONT_SMALL);
        lbl.setForeground(AppTheme.TEXT_SECONDARY);
        row.add(swatch);
        row.add(lbl);
        return row;
    }

    private void onTimerTick() {
        if (submitted) return;
        remainingSeconds--;
        updateTimerDisplay();
        if (remainingSeconds <= 0) {
            countdownTimer.stop();
            submitExamNow(true);
        }
    }

    @Override
    public void dispose() {
        if (countdownTimer != null) {
            countdownTimer.stop();
        }
        super.dispose();
    }

    public int getRemainingSeconds() {
        return remainingSeconds;
    }

    public boolean isSubmitted() {
        return submitted;
    }

    public String getSelectedAnswerForQuestion(int questionId) {
        return selectedAnswers.get(questionId);
    }

    public void selectOptionForCurrentQuestion(String optionKey) {
        if (submitted || optionKey == null) return;
        for (int i = 0; i < optionKeys.length; i++) {
            if (optionKeys[i].equalsIgnoreCase(optionKey)) {
                optionRadios[i].setSelected(true);
                selectOption(optionKeys[i]);
                return;
            }
        }
    }

    public void navigateToQuestion(int index) {
        goToQuestion(index);
    }

    public void forceSubmitForSessionClose() {
        submitExamNow(false);
    }

    private void updateTimerDisplay() {
        int mins = Math.max(0, remainingSeconds) / 60;
        int secs = Math.max(0, remainingSeconds) % 60;
        timerLabel.setText(String.format("%02d:%02d", mins, secs));
        if (remainingSeconds <= 30) {
            timerLabel.setForeground(new Color(248, 113, 113));
        } else if (remainingSeconds <= 120) {
            timerLabel.setForeground(new Color(251, 191, 36));
        } else {
            timerLabel.setForeground(Color.WHITE);
        }
    }

    private void renderCurrentQuestion() {
        Question q = questions.get(currentIndex);
        qBadgeLabel.setText("Question " + (currentIndex + 1) + " of " + questions.size());
        qMarksLabel.setText(" " + q.getMarks() + " Marks ");
        qPromptLabel.setText("<html><body style='width:620px'>" + escapeHtml(q.getQuestionText()) + "</body></html>");

        String[] texts = {q.getOptionA(), q.getOptionB(), q.getOptionC(), q.getOptionD()};
        String selected = selectedAnswers.get(q.getId());

        optionGroup.clearSelection();
        for (int i = 0; i < 4; i++) {
            optionRadios[i].setText("<html><body style='width:560px'><b>" + optionKeys[i] + ".</b>  "
                    + escapeHtml(texts[i]) + "</body></html>");
            boolean isChosen = optionKeys[i].equals(selected);
            optionRadios[i].setSelected(isChosen);
            optionCards[i].setBackground(isChosen ? AppTheme.LIGHT_BLUE_BG : Color.WHITE);
            optionCards[i].setBorderColor(isChosen ? AppTheme.BLUE_ACCENT : AppTheme.BORDER_SUBTLE);
        }

        prevBtn.setEnabled(currentIndex > 0);
        nextBtn.setEnabled(currentIndex < questions.size() - 1);
        reviewBtn.setText(markedForReview.contains(q.getId()) ? "Unmark Review" : "Mark for Review");

        updatePaletteAndProgress();
    }

    private void selectOption(String key) {
        if (submitted) return;
        Question q = questions.get(currentIndex);
        selectedAnswers.put(q.getId(), key);
        for (int i = 0; i < 4; i++) {
            boolean isChosen = optionKeys[i].equals(key);
            optionCards[i].setBackground(isChosen ? AppTheme.LIGHT_BLUE_BG : Color.WHITE);
            optionCards[i].setBorderColor(isChosen ? AppTheme.BLUE_ACCENT : AppTheme.BORDER_SUBTLE);
        }
        updatePaletteAndProgress();
    }

    private void clearCurrentChoice() {
        if (submitted) return;
        Question q = questions.get(currentIndex);
        selectedAnswers.remove(q.getId());
        optionGroup.clearSelection();
        for (RoundedPanel card : optionCards) {
            card.setBackground(Color.WHITE);
            card.setBorderColor(AppTheme.BORDER_SUBTLE);
        }
        updatePaletteAndProgress();
    }

    private void toggleMarkForReview() {
        if (submitted) return;
        Question q = questions.get(currentIndex);
        if (markedForReview.contains(q.getId())) {
            markedForReview.remove(q.getId());
        } else {
            markedForReview.add(q.getId());
        }
        reviewBtn.setText(markedForReview.contains(q.getId()) ? "Unmark Review" : "Mark for Review");
        updatePaletteAndProgress();
    }

    private void goToQuestion(int index) {
        if (submitted) return;
        if (index >= 0 && index < questions.size()) {
            currentIndex = index;
            renderCurrentQuestion();
        }
    }

    private void updatePaletteAndProgress() {
        int answeredCount = selectedAnswers.size();
        int unansweredCount = Math.max(0, questions.size() - answeredCount);
        int reviewCount = markedForReview.size();
        progressLabel.setText(String.format("%d/%d Answered • %d Unanswered • %d Review",
                answeredCount, questions.size(), unansweredCount, reviewCount));
        progressBar.setValue(answeredCount);

        for (int i = 0; i < questions.size(); i++) {
            JButton btn = paletteButtons[i];
            int qId = questions.get(i).getId();
            if (i == currentIndex) {
                btn.setBackground(AppTheme.NAVY_PRIMARY);
                btn.setForeground(Color.WHITE);
            } else if (markedForReview.contains(qId)) {
                btn.setBackground(AppTheme.WARNING_BG);
                btn.setForeground(AppTheme.WARNING_TEXT);
            } else if (selectedAnswers.containsKey(qId)) {
                btn.setBackground(AppTheme.LIGHT_BLUE_BG);
                btn.setForeground(AppTheme.NAVY_PRIMARY);
            } else {
                btn.setBackground(Color.WHITE);
                btn.setForeground(AppTheme.TEXT_SECONDARY);
            }
        }
    }

    private void confirmAndSubmit() {
        if (submitted) return;
        int answered = selectedAnswers.size();
        int unanswered = questions.size() - answered;
        int flagged = markedForReview.size();
        int mins = Math.max(0, remainingSeconds) / 60;
        int secs = Math.max(0, remainingSeconds) % 60;
        String msg = String.format(
                "Summary before final submission:\n• Answered: %d of %d\n• Unanswered: %d\n• Marked for Review: %d\n• Time Remaining: %02d:%02d\n\nOnce submitted, answers cannot be edited. Submit now?",
                answered, questions.size(), unanswered, flagged, mins, secs);
        if (UiUtils.showConfirm(this, "Confirm Examination Submission", msg)) {
            submitExamNow(false);
        }
    }

    private void attemptExitOrSubmit() {
        if (submitted) {
            dispose();
            return;
        }
        if (UiUtils.showConfirm(this, "Exit Exam",
                "Closing this window will submit your current answers.\nDo you want to submit and close?")) {
            submitExamNow(false);
        }
    }

    private synchronized void submitExamNow(boolean autoSubmitted) {
        if (submitted) return;
        submitted = true;
        countdownTimer.stop();
        setControlsEnabled(false);

        int timeTaken = Math.max(1, totalDurationSeconds - Math.max(0, remainingSeconds));
        try {
            ExamResult result = resultService.submitExam(exam, student, questions, selectedAnswers, timeTaken);
            dispose();
            if (onExamCompleted != null) {
                onExamCompleted.run();
            }
            if (showDialogsOnSubmit) {
                if (autoSubmitted) {
                    UiUtils.showInfo(parentWindow, "Time Expired — Auto-Submitted",
                            "Your exam duration ended. All answers have been automatically graded and saved.");
                }
                new ResultDetailDialog(parentWindow, result, resultService).setVisible(true);
            }
        } catch (Exception ex) {
            submitted = false;
            setControlsEnabled(true);
            if (showDialogsOnSubmit) {
                UiUtils.showError(this, "Failed to submit exam: " + ex.getMessage());
            } else {
                ex.printStackTrace();
            }
        }
    }

    private void setControlsEnabled(boolean enabled) {
        for (JRadioButton rb : optionRadios) {
            rb.setEnabled(enabled);
        }
        for (JButton btn : paletteButtons) {
            btn.setEnabled(enabled);
        }
        prevBtn.setEnabled(enabled && currentIndex > 0);
        nextBtn.setEnabled(enabled && currentIndex < questions.size() - 1);
        clearBtn.setEnabled(enabled);
        reviewBtn.setEnabled(enabled);
        submitBtn.setEnabled(enabled);
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
