package com.onlineexam.ui.admin;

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

/**
 * Main Administrator Dashboard window featuring Navy Blue sidebar navigation and modular management views.
 */
public class AdminDashboardFrame extends JFrame {
    private final CardLayout cardLayout = new CardLayout();
    private final JPanel contentPanel = new JPanel(cardLayout);
    private final JLabel pageTitleLabel = new JLabel("Overview");
    private final JLabel pageSubtitleLabel = new JLabel("Monitor examination activity, performance, and platform metrics.");

    private final SidebarNavPanel sidebar;
    private final AdminOverviewPanel overviewPanel;
    private final ManageExamsPanel examsPanel;
    private final ManageQuestionsPanel questionsPanel;
    private final ViewResultsPanel resultsPanel;
    private final ManageUsersPanel usersPanel;
    private final AdminArenaPanel arenaPanel;

    public AdminDashboardFrame(User adminUser) {
        super("Online Examination System — " + adminUser.getDashboardTitle());
        if (!SessionManager.getInstance().isAuthenticated()) {
            SessionManager.getInstance().startSession(adminUser);
        }
        SessionManager.getInstance().requireRole(Role.ADMIN);

        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(1120, 700));
        setSize(1240, 780);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());

        AuthService authService = new AuthService();
        ExamService examService = new ExamService();
        QuestionService questionService = new QuestionService();
        ResultService resultService = new ResultService();
        MindArenaService arenaService = new MindArenaService();

        sidebar = new SidebarNavPanel(adminUser, "Administrator Console", this::navigateTo, this::handleLogout);
        sidebar.addNavItem("overview", "Dashboard Overview", AppIcons.Kind.DASHBOARD);
        sidebar.addNavItem("exams", "Manage Exams", AppIcons.Kind.EXAMS);
        sidebar.addNavItem("questions", "Question Bank", AppIcons.Kind.QUESTIONS);
        sidebar.addNavItem("users", "Student Management", AppIcons.Kind.STUDENTS);
        sidebar.addNavItem("results", "Result Management", AppIcons.Kind.RESULTS);
        sidebar.addNavItem("arena", "Mind Arena Analytics", AppIcons.Kind.PLAY);
        sidebar.setActiveItem("overview");
        add(sidebar, BorderLayout.WEST);

        // Main Right Area (Top Header + CardLayout Views)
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

        overviewPanel = new AdminOverviewPanel(resultService, this::navigateTo);
        questionsPanel = new ManageQuestionsPanel(examService, questionService);
        examsPanel = new ManageExamsPanel(examService, adminUser, selectedExam -> {
            sidebar.setActiveItem("questions");
            updateHeader("questions");
            questionsPanel.selectExamAndRefresh(selectedExam.getId());
            cardLayout.show(contentPanel, "questions");
        });
        resultsPanel = new ViewResultsPanel(resultService, examService);
        usersPanel = new ManageUsersPanel(authService, resultService, adminUser);
        arenaPanel = new AdminArenaPanel(arenaService);

        contentPanel.add(overviewPanel, "overview");
        contentPanel.add(examsPanel, "exams");
        contentPanel.add(questionsPanel, "questions");
        contentPanel.add(resultsPanel, "results");
        contentPanel.add(usersPanel, "users");
        contentPanel.add(arenaPanel, "arena");

        rightArea.add(contentPanel, BorderLayout.CENTER);
        add(rightArea, BorderLayout.CENTER);
    }

    private void navigateTo(String key) {
        sidebar.setActiveItem(key);
        updateHeader(key);
        switch (key) {
            case "overview" -> overviewPanel.refreshData();
            case "exams" -> examsPanel.refreshData();
            case "questions" -> questionsPanel.refreshExamsAndQuestions(null);
            case "results" -> resultsPanel.refreshData();
            case "users" -> usersPanel.refreshData();
            case "arena" -> arenaPanel.refreshData();
        }
        cardLayout.show(contentPanel, key);
    }

    private void updateHeader(String key) {
        switch (key) {
            case "overview" -> {
                pageTitleLabel.setText("Dashboard Overview");
                pageSubtitleLabel.setText("Monitor examination activity, performance, and platform metrics.");
            }
            case "exams" -> {
                pageTitleLabel.setText("Manage Examinations");
                pageSubtitleLabel.setText("Create, edit, publish, and organize online examinations.");
            }
            case "questions" -> {
                pageTitleLabel.setText("Question Bank");
                pageSubtitleLabel.setText("Author and maintain multiple-choice questions for each exam.");
            }
            case "results" -> {
                pageTitleLabel.setText("Result Management");
                pageSubtitleLabel.setText("View all examination results, filter by student or exam, and export CSV.");
            }
            case "users" -> {
                pageTitleLabel.setText("Student & User Management");
                pageSubtitleLabel.setText("Search registered students, view student details, and manage accounts.");
            }
            case "arena" -> {
                pageTitleLabel.setText("Mind Arena Analytics");
                pageSubtitleLabel.setText("Monitor student engagement, game scores, and Mind Arena leaderboards.");
            }
        }
    }

    private void handleLogout() {
        if (UiUtils.showConfirm(this, "Sign Out", "Are you sure you want to sign out?")) {
            SessionManager.getInstance().logout();
            dispose();
            AppNavigator.openLogin("");
        }
    }
}
