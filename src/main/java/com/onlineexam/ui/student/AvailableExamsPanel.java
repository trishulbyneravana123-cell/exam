package com.onlineexam.ui.student;

import com.onlineexam.model.Exam;
import com.onlineexam.model.ExamResult;
import com.onlineexam.model.Question;
import com.onlineexam.model.User;
import com.onlineexam.service.ExamService;
import com.onlineexam.service.QuestionService;
import com.onlineexam.service.ResultService;
import com.onlineexam.ui.components.RoundedButton;
import com.onlineexam.ui.components.RoundedPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JComboBox;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTextField;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;
import javax.swing.event.DocumentEvent;
import javax.swing.event.DocumentListener;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.GridLayout;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Displays examinations as modern cards showing availability status, metadata,
 * attempt policy, instructions dialog, and launch controls.
 */
public class AvailableExamsPanel extends JPanel {
    private static final String FILTER_ALL = "All Examinations";
    private static final String FILTER_AVAILABLE = "Available Only";
    private static final String FILTER_INACTIVE = "Inactive";

    private User student;
    private final ExamService examService;
    private final QuestionService questionService;
    private final ResultService resultService;
    private final Runnable onExamCompleted;

    private final JComboBox<String> statusFilterCombo;
    private final JTextField searchField;
    private final JPanel cardsGrid;
    private List<Exam> allExams = List.of();
    private Map<Integer, Double> bestScoreByExam = new HashMap<>();
    private Map<Integer, Integer> attemptCountByExam = new HashMap<>();
    private ExamSessionFrame activeSession;

    public AvailableExamsPanel(User student, ExamService examService,
                               QuestionService questionService, ResultService resultService,
                               Runnable onExamCompleted) {
        this.student = student;
        this.examService = examService;
        this.questionService = questionService;
        this.resultService = resultService;
        this.onExamCompleted = onExamCompleted;

        setBackground(AppTheme.BG_CANVAS);
        setLayout(new BorderLayout(0, 16));
        setBorder(new EmptyBorder(24, 28, 24, 28));

        RoundedPanel toolbar = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        toolbar.setLayout(new BorderLayout());
        toolbar.setBorder(new EmptyBorder(14, 18, 14, 18));

        JPanel searchRow = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 0));
        searchRow.setOpaque(false);

        JLabel filterLbl = new JLabel("Status:");
        filterLbl.setFont(AppTheme.FONT_BODY_BOLD);
        filterLbl.setForeground(AppTheme.NAVY_PRIMARY);
        statusFilterCombo = new JComboBox<>(new String[]{FILTER_ALL, FILTER_AVAILABLE, FILTER_INACTIVE});
        statusFilterCombo.setPreferredSize(new Dimension(160, 36));
        statusFilterCombo.addActionListener(e -> renderCards());

        searchField = UiUtils.createSearchField(20, "Search exams by title or subject...");
        searchField.setPreferredSize(new Dimension(260, 38));
        searchField.getDocument().addDocumentListener(new DocumentListener() {
            @Override public void insertUpdate(DocumentEvent e) { renderCards(); }
            @Override public void removeUpdate(DocumentEvent e) { renderCards(); }
            @Override public void changedUpdate(DocumentEvent e) { renderCards(); }
        });

        searchRow.add(filterLbl);
        searchRow.add(statusFilterCombo);
        searchRow.add(searchField);

        RoundedButton refreshBtn = new RoundedButton(
                "Refresh", AppIcons.of(AppIcons.Kind.REFRESH, 14, AppTheme.NAVY_PRIMARY), RoundedButton.Variant.OUTLINE);
        refreshBtn.addActionListener(e -> refreshData());

        toolbar.add(searchRow, BorderLayout.WEST);
        toolbar.add(refreshBtn, BorderLayout.EAST);
        add(toolbar, BorderLayout.NORTH);

        cardsGrid = new JPanel(new GridLayout(0, 2, 18, 18));
        cardsGrid.setOpaque(false);

        JPanel gridWrapper = new JPanel(new BorderLayout());
        gridWrapper.setOpaque(false);
        gridWrapper.add(cardsGrid, BorderLayout.NORTH);

        JScrollPane scroll = new JScrollPane(gridWrapper);
        scroll.setBorder(null);
        scroll.getViewport().setBackground(AppTheme.BG_CANVAS);
        scroll.getVerticalScrollBar().setUnitIncrement(16);
        add(scroll, BorderLayout.CENTER);

        refreshData();
    }

    public void updateStudent(User updatedStudent) {
        this.student = updatedStudent;
    }

    public ExamSessionFrame getActiveSession() {
        return activeSession;
    }

    public void refreshData() {
        try {
            allExams = examService.getAllExams().stream()
                    .sorted(Comparator.comparing(Exam::isPublished).reversed()
                            .thenComparing(Exam::getTitle, String.CASE_INSENSITIVE_ORDER))
                    .toList();

            bestScoreByExam = new HashMap<>();
            attemptCountByExam = new HashMap<>();
            for (ExamResult r : resultService.getResultsForStudent(student.getId())) {
                bestScoreByExam.merge(r.getExamId(), r.getPercentage(), Math::max);
                attemptCountByExam.merge(r.getExamId(), 1, Integer::sum);
            }
            renderCards();
        } catch (Exception ex) {
            UiUtils.showError(this, "Failed to load examinations: " + ex.getMessage());
        }
    }

    private void renderCards() {
        cardsGrid.removeAll();
        String query = searchField.getText() == null ? "" : searchField.getText().trim().toLowerCase();
        String statusMode = (String) statusFilterCombo.getSelectedItem();

        int count = 0;
        for (Exam exam : allExams) {
            boolean matchesStatus = switch (statusMode == null ? FILTER_ALL : statusMode) {
                case FILTER_AVAILABLE -> exam.isPublished();
                case FILTER_INACTIVE -> !exam.isPublished();
                default -> true;
            };
            boolean matchesQuery = query.isEmpty()
                    || exam.getTitle().toLowerCase().contains(query)
                    || exam.getSubject().toLowerCase().contains(query);
            if (matchesStatus && matchesQuery) {
                cardsGrid.add(createExamCard(exam));
                count++;
            }
        }

        if (count == 0) {
            RoundedPanel empty = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
            empty.setBorder(new EmptyBorder(32, 24, 32, 24));
            JLabel msg = new JLabel("No examinations match your current filter.");
            msg.setFont(AppTheme.FONT_BODY);
            msg.setForeground(AppTheme.TEXT_SECONDARY);
            empty.add(msg);
            cardsGrid.add(empty);
        }

        cardsGrid.revalidate();
        cardsGrid.repaint();
    }

    private JPanel createExamCard(Exam exam) {
        RoundedPanel card = new RoundedPanel(14, Color.WHITE, AppTheme.BORDER_SUBTLE);
        card.setLayout(new BorderLayout(0, 14));
        card.setBorder(new EmptyBorder(20, 22, 18, 22));

        int attempts = attemptCountByExam.getOrDefault(exam.getId(), 0);
        Double best = bestScoreByExam.get(exam.getId());
        boolean singleAttemptBlocked = !exam.isAllowMultipleAttempts() && attempts > 0;
        boolean canStart = exam.isPublished() && exam.getQuestionCount() > 0 && !singleAttemptBlocked;

        // Header: Subject Pill + Availability Status Pill
        JPanel top = new JPanel(new BorderLayout(8, 0));
        top.setOpaque(false);

        JLabel subjectPill = new JLabel(" " + exam.getSubject().toUpperCase() + " ");
        subjectPill.setFont(AppTheme.FONT_SMALL_BOLD);
        subjectPill.setOpaque(true);
        subjectPill.setBackground(AppTheme.LIGHT_BLUE_BG);
        subjectPill.setForeground(AppTheme.NAVY_PRIMARY);
        subjectPill.setBorder(new EmptyBorder(4, 10, 4, 10));

        JPanel rightPills = new JPanel(new FlowLayout(FlowLayout.RIGHT, 6, 0));
        rightPills.setOpaque(false);

        if (best != null) {
            JLabel bestPill = new JLabel(String.format(" BEST: %.1f%% ", best));
            bestPill.setFont(AppTheme.FONT_SMALL_BOLD);
            bestPill.setOpaque(true);
            bestPill.setBackground(AppTheme.LIGHT_BLUE_BG);
            bestPill.setForeground(AppTheme.NAVY_PRIMARY);
            bestPill.setBorder(new EmptyBorder(4, 9, 4, 9));
            rightPills.add(bestPill);
        }

        JLabel availPill;
        if (!exam.isPublished()) {
            availPill = createStatusPill(" INACTIVE ", AppTheme.DANGER_BG, AppTheme.DANGER_TEXT);
        } else if (singleAttemptBlocked) {
            availPill = createStatusPill(" COMPLETED (1 ATTEMPT) ", AppTheme.WARNING_BG, AppTheme.WARNING_TEXT);
        } else if (exam.getQuestionCount() <= 0) {
            availPill = createStatusPill(" NO QUESTIONS ", AppTheme.WARNING_BG, AppTheme.WARNING_TEXT);
        } else {
            availPill = createStatusPill(" AVAILABLE ", AppTheme.SUCCESS_BG, AppTheme.SUCCESS_TEXT);
        }
        rightPills.add(availPill);

        top.add(subjectPill, BorderLayout.WEST);
        top.add(rightPills, BorderLayout.EAST);

        // Center: Title & Description
        JPanel body = new JPanel();
        body.setOpaque(false);
        body.setLayout(new BoxLayout(body, BoxLayout.Y_AXIS));

        JLabel title = new JLabel(exam.getTitle());
        title.setFont(AppTheme.FONT_H2);
        title.setForeground(AppTheme.NAVY_DARK);
        title.setAlignmentX(LEFT_ALIGNMENT);

        String descText = (exam.getDescription() == null || exam.getDescription().isBlank())
                ? "Complete all multiple-choice questions within the allotted exam duration."
                : exam.getDescription();
        String safeDesc = descText.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
        JLabel desc = new JLabel("<html><body style='width:340px'>" + safeDesc + "</body></html>");
        desc.setFont(AppTheme.FONT_BODY);
        desc.setForeground(AppTheme.TEXT_SECONDARY);
        desc.setAlignmentX(LEFT_ALIGNMENT);

        JLabel policyLbl = new JLabel(exam.isAllowMultipleAttempts()
                ? "Attempt Policy: Multiple attempts permitted"
                : "Attempt Policy: Single attempt only");
        policyLbl.setFont(AppTheme.FONT_SMALL);
        policyLbl.setForeground(AppTheme.TEXT_MUTED);
        policyLbl.setAlignmentX(LEFT_ALIGNMENT);

        body.add(title);
        body.add(Box.createVerticalStrut(6));
        body.add(desc);
        body.add(Box.createVerticalStrut(8));
        body.add(policyLbl);

        // Footer: Metadata + Start Button
        JPanel footer = new JPanel(new BorderLayout(8, 0));
        footer.setOpaque(false);

        JLabel meta = new JLabel(String.format("%d Questions  •  %d Mins  •  %d Marks (Pass: %d)",
                exam.getQuestionCount(), exam.getDurationMinutes(),
                exam.getTotalMarks(), exam.getPassingMarks()));
        meta.setFont(AppTheme.FONT_SMALL_BOLD);
        meta.setForeground(AppTheme.TEXT_MUTED);

        String btnLabel = !exam.isPublished()
                ? "Inactive"
                : (singleAttemptBlocked ? "Attempted" : "Start Exam");
        RoundedButton startBtn = new RoundedButton(
                btnLabel,
                canStart ? AppIcons.of(AppIcons.Kind.PLAY, 13, Color.WHITE) : null,
                canStart ? RoundedButton.Variant.PRIMARY : RoundedButton.Variant.OUTLINE);
        startBtn.setEnabled(canStart);
        startBtn.addActionListener(e -> launchExam(exam));

        footer.add(meta, BorderLayout.WEST);
        footer.add(startBtn, BorderLayout.EAST);

        card.add(top, BorderLayout.NORTH);
        card.add(body, BorderLayout.CENTER);
        card.add(footer, BorderLayout.SOUTH);
        return card;
    }

    private JLabel createStatusPill(String text, Color bg, Color fg) {
        JLabel lbl = new JLabel(text);
        lbl.setFont(AppTheme.FONT_SMALL_BOLD);
        lbl.setOpaque(true);
        lbl.setBackground(bg);
        lbl.setForeground(fg);
        lbl.setBorder(new EmptyBorder(4, 10, 4, 10));
        return lbl;
    }

    private void launchExam(Exam exam) {
        if (activeSession != null && activeSession.isDisplayable()) {
            activeSession.toFront();
            UiUtils.showInfo(this, "Exam In Progress",
                    "Please complete or submit your currently open examination before starting another.");
            return;
        }
        try {
            Exam verifiedExam = examService.verifyStudentEligibility(exam.getId(), student.getId());
            List<Question> questions = questionService.getQuestionsForExam(verifiedExam.getId());
            if (questions.isEmpty()) {
                UiUtils.showError(this, "This exam currently has no questions. Please notify an administrator.");
                return;
            }

            ExamInstructionsDialog instructions = new ExamInstructionsDialog(
                    SwingUtilities.getWindowAncestor(this), verifiedExam, questions.size());
            instructions.setVisible(true);
            if (!instructions.isConfirmedToStart()) {
                return;
            }

            activeSession = new ExamSessionFrame(
                    SwingUtilities.getWindowAncestor(this),
                    verifiedExam,
                    student,
                    questions,
                    resultService,
                    onExamCompleted
            );
            activeSession.setVisible(true);
        } catch (IllegalStateException | IllegalArgumentException ex) {
            UiUtils.showError(this, ex.getMessage());
            refreshData();
        } catch (Exception ex) {
            UiUtils.showError(this, "Could not start exam: " + ex.getMessage());
        }
    }
}
