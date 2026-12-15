package com.onlineexam.ui.student;

import com.onlineexam.model.Role;
import com.onlineexam.model.User;
import com.onlineexam.service.AuthService;
import com.onlineexam.service.ExamService;
import com.onlineexam.service.MindArenaService;
import com.onlineexam.service.QuestionService;
import com.onlineexam.service.ResultService;
import com.onlineexam.service.SessionManager;
import com.onlineexam.ui.AppNavigator;
import com.onlineexam.ui.components.SidebarNavPanel;
import com.onlineexam.ui.components.UiUtils;
import com.onlineexam.ui.theme.AppIcons;
import com.onlineexam.ui.theme.AppTheme;

import javax.swing.BorderFactory;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import java.awt.BorderLayout;
import java.awt.CardLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.event.WindowAdapter;
import java.awt.event.WindowEvent;

/**
 * Main Student Portal window featuring Navy Blue sidebar navigation and exam/results views.
 */
public class StudentDashboardFrame extends JFrame {
    private final CardLayout cardLayout = new CardLayout();
    private final JPanel contentPanel = new JPanel(cardLayout);
    private final JLabel pageTitleLabel = new JLabel("Student Dashboard");
    private final JLabel pageSubtitleLabel = new JLabel("View your examination progress and launch available tests.");

    private final SidebarNavPanel sidebar;
    private final StudentOverviewPanel overviewPanel;
    private final AvailableExamsPanel examsPanel;
    private final MindArenaPanel mindArenaPanel;
    private final StudentResultsPanel resultsPanel;
    private final StudentProfilePanel profilePanel;

    public StudentDashboardFrame(User student) {
        super("Online Examination System — " + student.getDashboardTitle());
        if (!SessionManager.getInstance().isAuthenticated()) {
            SessionManager.getInstance().startSession(student);
        }
        SessionManager.getInstance().requireRole(Role.STUDENT);

        setDefaultCloseOperation(JFrame.DO_NOTHING_ON_CLOSE);
        setMinimumSize(new Dimension(1100, 680));
        setSize(1200, 760);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());

        addWindowListener(new WindowAdapter() {
            @Override
            public void windowClosing(WindowEvent e) {
                handleWindowExit();
            }
        });

        AuthService authService = new AuthService();
        ExamService examService = new ExamService();
        QuestionService questionService = new QuestionService();
        ResultService resultService = new ResultService();
        MindArenaService arenaService = new MindArenaService();

        sidebar = new SidebarNavPanel(student, "Student Portal", this::navigateTo, this::handleLogout);
        sidebar.addNavItem("overview", "Dashboard", AppIcons.Kind.DASHBOARD);
        sidebar.addNavItem("exams", "Available Exams", AppIcons.Kind.EXAMS);
        sidebar.addNavItem("arena", "Mind Arena", AppIcons.Kind.PLAY);
        sidebar.addNavItem("results", "My Results", AppIcons.Kind.RESULTS);
        sidebar.addNavItem("profile", "My Profile", AppIcons.Kind.PROFILE);
        sidebar.setActiveItem("overview");
        add(sidebar, BorderLayout.WEST);

        JPanel rightArea = new JPanel(new BorderLayout());
        rightArea.setBackground(AppTheme.BG_CANVAS);

        JPanel topHeader = new JPanel(new BorderLayout());
        topHeader.setBackground(Color.WHITE);
        topHeader.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createMatteBorder(0, 0, 1, 0, AppTheme.BORDER_SUBTLE),
                new EmptyBorder(16, 28, 16, 28)
        ));

        JPanel titleStack = new JPanel(new BorderLayout(0, 2));
        titleStack.setOpaque(false);
        pageTitleLabel.setFont(AppTheme.FONT_H1);
        pageTitleLabel.setForeground(AppTheme.NAVY_DARK);
        pageSubtitleLabel.setFont(AppTheme.FONT_SMALL);
        pageSubtitleLabel.setForeground(AppTheme.TEXT_SECONDARY);
        titleStack.add(pageTitleLabel, BorderLayout.NORTH);
        titleStack.add(pageSubtitleLabel, BorderLayout.SOUTH);

        JLabel rolePill = new JLabel("  " + SessionManager.getInstance().getSessionSummary() + "  ");
        rolePill.setFont(AppTheme.FONT_SMALL_BOLD);
        rolePill.setOpaque(true);
        rolePill.setBackground(AppTheme.LIGHT_BLUE_BG);
        rolePill.setForeground(AppTheme.NAVY_PRIMARY);
        rolePill.setBorder(new EmptyBorder(6, 12, 6, 12));

        topHeader.add(titleStack, BorderLayout.WEST);
        topHeader.add(rolePill, BorderLayout.EAST);
        rightArea.add(topHeader, BorderLayout.NORTH);

        overviewPanel = new StudentOverviewPanel(student, resultService, this::navigateTo);
        examsPanel = new AvailableExamsPanel(student, examService, questionService, resultService, this::refreshAll);
        mindArenaPanel = new MindArenaPanel(student, arenaService);
        resultsPanel = new StudentResultsPanel(student, resultService);
        profilePanel = new StudentProfilePanel(student, authService, this::handleProfileUpdated);

        contentPanel.add(overviewPanel, "overview");
        contentPanel.add(examsPanel, "exams");
        contentPanel.add(mindArenaPanel, "arena");
        contentPanel.add(resultsPanel, "results");
        contentPanel.add(profilePanel, "profile");

        rightArea.add(contentPanel, BorderLayout.CENTER);
        add(rightArea, BorderLayout.CENTER);
    }

    private void handleProfileUpdated(User updatedStudent) {
        sidebar.updateUserDisplay(updatedStudent);
        overviewPanel.updateStudent(updatedStudent);
        examsPanel.updateStudent(updatedStudent);
    }

    private void refreshAll() {
        overviewPanel.refreshData();
        examsPanel.refreshData();
        resultsPanel.refreshData();
    }

    private void navigateTo(String key) {
        sidebar.setActiveItem(key);
        switch (key) {
            case "overview" -> {
                pageTitleLabel.setText("Student Dashboard");
                pageSubtitleLabel.setText("View your examination progress and recent results.");
                overviewPanel.refreshData();
            }
            case "exams" -> {
                pageTitleLabel.setText("Available Examinations");
                pageSubtitleLabel.setText("Select a published examination to begin your timed attempt.");
                examsPanel.refreshData();
            }
            case "arena" -> {
                pageTitleLabel.setText("Mind Arena — Brain Training Zone");
                pageSubtitleLabel.setText("Train Your Brain. Challenge Your Limits.");
                mindArenaPanel.refreshData();
            }
            case "results" -> {
                pageTitleLabel.setText("My Results");
                pageSubtitleLabel.setText("Review your scores and question-by-question answer breakdowns.");
                resultsPanel.refreshData();
            }
            case "profile" -> {
                pageTitleLabel.setText("My Profile & Security");
                pageSubtitleLabel.setText("View your account information and update your password.");
            }
        }
        cardLayout.show(contentPanel, key);
    }

    private void handleLogout() {
        ExamSessionFrame active = examsPanel.getActiveSession();
        if (active != null && active.isDisplayable() && !active.isSubmitted()) {
            if (!UiUtils.showConfirm(this, "Active Exam In Progress",
                    "You have an active examination in progress.\nSigning out will submit your current answers first. Continue?")) {
                return;
            }
            active.forceSubmitForSessionClose();
        } else if (!UiUtils.showConfirm(this, "Sign Out", "Are you sure you want to sign out?")) {
            return;
        }
        SessionManager.getInstance().logout();
        dispose();
        AppNavigator.openLogin("");
    }

    private void handleWindowExit() {
        ExamSessionFrame active = examsPanel.getActiveSession();
        if (active != null && active.isDisplayable() && !active.isSubmitted()) {
            if (!UiUtils.showConfirm(this, "Active Exam In Progress",
                    "Closing the application will submit your current examination answers.\nSubmit and exit?")) {
                return;
            }
            active.forceSubmitForSessionClose();
        }
        SessionManager.getInstance().logout();
        dispose();
        System.exit(0);
    }
}
