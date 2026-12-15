package com.onlineexam;

import com.onlineexam.db.DatabaseManager;
import com.onlineexam.model.Exam;
import com.onlineexam.model.ExamResult;
import com.onlineexam.model.Question;
import com.onlineexam.model.Role;
import com.onlineexam.model.StudentAnswer;
import com.onlineexam.model.StudentUser;
import com.onlineexam.model.User;
import com.onlineexam.service.AuthService;
import com.onlineexam.service.ExamService;
import com.onlineexam.service.MindArenaService;
import com.onlineexam.service.PasswordHasher;
import com.onlineexam.service.QuestionService;
import com.onlineexam.service.ResultService;
import com.onlineexam.service.SessionManager;
import com.onlineexam.ui.admin.AdminDashboardFrame;
import com.onlineexam.ui.admin.StudentDetailsDialog;
import com.onlineexam.ui.auth.LoginFrame;
import com.onlineexam.ui.auth.RegisterFrame;
import com.onlineexam.ui.shared.ResultDetailDialog;
import com.onlineexam.ui.student.ExamInstructionsDialog;
import com.onlineexam.ui.student.ExamSessionFrame;
import com.onlineexam.ui.student.StudentDashboardFrame;
import com.onlineexam.ui.theme.AppTheme;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import javax.swing.SwingUtilities;
import java.awt.GraphicsEnvironment;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Integration tests covering schema initialization, seed data, hashing, auth, exam CRUD, and grading.
 */
class OnlineExamSystemTest {

    @TempDir
    Path tempDir;

    private AuthService authService;
    private ExamService examService;
    private QuestionService questionService;
    private ResultService resultService;

    @BeforeEach
    void setUp() {
        SessionManager.getInstance().logout();
        Path dbPath = tempDir.resolve("test_online_exam.db");
        DatabaseManager.configureDatabasePath(dbPath.toString());
        DatabaseManager.initializeDatabase();

        authService = new AuthService();
        examService = new ExamService();
        questionService = new QuestionService();
        resultService = new ResultService();
    }

    @Test
    void passwordHashingUsesUniqueSaltsAndVerifiesCorrectly() {
        String h1 = PasswordHasher.hash("secret123");
        String h2 = PasswordHasher.hash("secret123");
        assertNotEquals(h1, h2);
        assertTrue(PasswordHasher.verify("secret123", h1));
        assertTrue(PasswordHasher.verify("secret123", h2));
        assertFalse(PasswordHasher.verify("wrongpass", h1));
    }

    @Test
    void seededUsersAuthenticateWithExpectedRoles() throws Exception {
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou");
        assertEquals(Role.ADMIN, admin.getRole());
        assertTrue(admin.canManageExams());

        User student = authService.login("alice@student.edu", "student123");
        assertEquals(Role.STUDENT, student.getRole());
        assertFalse(student.canManageExams());
    }

    @Test
    void registrationValidatesDuplicatesAndLogsInNewStudent() throws Exception {
        StudentUser created = authService.registerStudent(
                "Charlie Brown", "charlie_b", "charlie@student.edu", "pass1234", "pass1234");
        assertTrue(created.isPersisted());
        assertEquals(Role.STUDENT, created.getRole());

        assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudent("Dup", "charlie_b", "other@student.edu", "pass1234", "pass1234"));
        assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudent("Dup2", "charlie2", "charlie@student.edu", "pass1234", "pass1234"));

        User loggedIn = authService.login("charlie_b", "pass1234");
        assertEquals(created.getId(), loggedIn.getId());
    }

    @Test
    void examAndQuestionLifecycleRecalculatesMarksAndGradesAttempt() throws Exception {
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou");
        User student = authService.login("alice", "student123");

        Exam createdExam = examService.createExam(
                "Java Concurrency Quiz", "Advanced Java", "Threads and Executors",
                20, 10, false, admin.getId());

        // Publishing before adding questions must fail
        assertThrows(IllegalArgumentException.class, () -> examService.setPublished(createdExam.getId(), true));

        Question q1 = questionService.addQuestion(createdExam.getId(),
                "Which interface represents a task returning a value?",
                "Runnable", "Callable", "Thread", "Future", "B", 10, "Callable<V> returns V.");
        Question q2 = questionService.addQuestion(createdExam.getId(),
                "Which keyword ensures mutual exclusion on a block?",
                "volatile", "synchronized", "transient", "native", "B", 10, "synchronized acquires an intrinsic lock.");

        Exam reloaded = examService.getExamById(createdExam.getId()).orElseThrow();
        assertEquals(20, reloaded.getTotalMarks());
        assertEquals(2, reloaded.getQuestionCount());

        examService.setPublished(createdExam.getId(), true);
        Exam published = examService.getExamById(createdExam.getId()).orElseThrow();
        assertTrue(published.isPublished());

        List<Question> questions = questionService.getQuestionsForExam(createdExam.getId());
        Map<Integer, String> selected = new HashMap<>();
        selected.put(q1.getId(), "B"); // correct (+10)
        selected.put(q2.getId(), "A"); // wrong (+0)

        ExamResult result = resultService.submitExam(published, student, questions, selected, 95);
        assertEquals(10, result.getScore());
        assertEquals(20, result.getTotalMarks());
        assertEquals(50.0, result.getPercentage(), 0.01);
        assertEquals(1, result.getCorrectCount());
        assertEquals(1, result.getWrongCount());
        assertEquals(0, result.getUnansweredCount());
        assertTrue(result.isPassed());

        List<StudentAnswer> breakdown = resultService.getAnswersForResult(result.getId());
        assertEquals(2, breakdown.size());
    }

    @Test
    void swingFramesAndDialogsConstructCleanly() throws Exception {
        Assumptions.assumeFalse(GraphicsEnvironment.isHeadless(), "Skipping Swing UI construction in headless mode");

        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou");
        User student = authService.login("alice", "student123");
        List<Exam> exams = examService.getPublishedExams();
        assertFalse(exams.isEmpty());
        Exam firstExam = exams.get(0);
        List<Question> questions = questionService.getQuestionsForExam(firstExam.getId());
        List<ExamResult> results = resultService.getAllResults();
        assertFalse(results.isEmpty());

        SwingUtilities.invokeAndWait(() -> {
            AppTheme.setupLookAndFeel();

            LoginFrame loginFrame = new LoginFrame();
            loginFrame.pack();
            loginFrame.dispose();

            RegisterFrame registerFrame = new RegisterFrame();
            registerFrame.pack();
            registerFrame.dispose();

            SessionManager.getInstance().startSession(admin);
            AdminDashboardFrame adminFrame = new AdminDashboardFrame(admin);
            adminFrame.dispose();

            SessionManager.getInstance().startSession(student);
            StudentDashboardFrame studentFrame = new StudentDashboardFrame(student);
            studentFrame.dispose();

            ExamSessionFrame examFrame = new ExamSessionFrame(
                    null, firstExam, student, questions, resultService, () -> {});
            examFrame.dispose();

            ResultDetailDialog detailDialog = new ResultDetailDialog(null, results.get(0), resultService);
            detailDialog.dispose();
        });
    }

    @Test
    void countdownTimerTriggersAutoSubmissionAndSavesResult() throws Exception {
        Assumptions.assumeFalse(GraphicsEnvironment.isHeadless(), "Skipping Swing timer test in headless mode");

        User student = authService.login("bob", "student123");
        int beforeCount = resultService.getResultsForStudent(student.getId()).size();

        Exam exam = examService.getPublishedExams().get(0);
        List<Question> questions = questionService.getQuestionsForExam(exam.getId());
        assertFalse(questions.isEmpty());

        CountDownLatch submittedLatch = new CountDownLatch(1);
        AtomicReference<ExamSessionFrame> frameRef = new AtomicReference<>();

        SwingUtilities.invokeAndWait(() -> {
            AppTheme.setupLookAndFeel();
            ExamSessionFrame session = new ExamSessionFrame(
                    null, exam, student, questions, resultService,
                    submittedLatch::countDown, 2, false);
            session.selectOptionForCurrentQuestion(questions.get(0).getCorrectOption());
            session.setVisible(true);
            frameRef.set(session);
        });

        boolean completed = submittedLatch.await(6, TimeUnit.SECONDS);
        assertTrue(completed, "Countdown timer should auto-submit exam when duration expires");

        SwingUtilities.invokeAndWait(() -> {
            if (frameRef.get() != null && frameRef.get().isDisplayable()) {
                frameRef.get().dispose();
            }
        });

        List<ExamResult> afterResults = resultService.getResultsForStudent(student.getId());
        assertEquals(beforeCount + 1, afterResults.size());
        ExamResult latest = afterResults.get(0);
        assertEquals(exam.getId(), latest.getExamId());
        assertEquals(questions.get(0).getMarks(), latest.getScore());
        assertEquals(questions.size(), resultService.getAnswersForResult(latest.getId()).size());
    }

    @Test
    void roleBasedAuthenticationAndSessionLifecycleWorkEndToEnd() throws Exception {
        SessionManager session = SessionManager.getInstance();
        assertFalse(session.isAuthenticated());

        // Student cannot log in as Admin
        IllegalArgumentException mismatchEx = assertThrows(IllegalArgumentException.class,
                () -> authService.login("alice", "student123", Role.ADMIN));
        assertTrue(mismatchEx.getMessage().contains("Access denied"));
        assertFalse(session.isAuthenticated());

        // Admin login starts Admin session
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou", Role.ADMIN);
        assertTrue(session.isAuthenticated());
        assertTrue(session.hasRole(Role.ADMIN));
        assertNotNull(session.getSessionId());
        assertNotNull(session.getLoginTime());
        assertEquals(admin.getId(), session.requireRole(Role.ADMIN).getId());
        assertThrows(SecurityException.class, () -> session.requireRole(Role.STUDENT));

        // Logout clears session
        authService.logout();
        assertFalse(session.isAuthenticated());
        assertNull(session.getSessionId());
        assertThrows(IllegalStateException.class, session::requireAuthenticatedUser);

        // Student login starts Student session
        User student = authService.login("alice@student.edu", "student123", Role.STUDENT);
        assertTrue(session.isAuthenticated());
        assertTrue(session.hasRole(Role.STUDENT));
        assertEquals(student.getId(), session.requireRole(Role.STUDENT).getId());
        assertThrows(SecurityException.class, () -> session.requireRole(Role.ADMIN));
    }

    @Test
    void invalidLoginErrorsAndDuplicateEmailPreventionAreEnforced() throws Exception {
        // Invalid credentials & blank inputs
        assertThrows(IllegalArgumentException.class, () -> authService.login("", "admin123"));
        assertThrows(IllegalArgumentException.class, () -> authService.login("trishulbyneravana123@gmail.com", ""));
        IllegalArgumentException wrongPass = assertThrows(IllegalArgumentException.class,
                () -> authService.login("trishulbyneravana123@gmail.com", "wrongpassword"));
        assertEquals("Invalid username/email/USN or password.", wrongPass.getMessage());
        assertFalse(SessionManager.getInstance().isAuthenticated());

        // Deactivated user blocked from logging in
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou", Role.ADMIN);
        User bob = authService.login("bob", "student123", Role.STUDENT);
        authService.setUserActive(bob.getId(), false, admin.getId());
        assertThrows(IllegalStateException.class, () -> authService.login("bob", "student123"));

        // 4-field student registration (name, email, password, confirmPassword) & duplicate email check
        StudentUser diana = authService.registerStudent(
                "Diana Prince", "diana@student.edu", "securePass1", "securePass1");
        assertTrue(diana.isPersisted());
        assertEquals("diana", diana.getUsername());
        assertEquals(Role.STUDENT, diana.getRole());

        IllegalArgumentException dupEmail = assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudent("Diana Clone", "DIANA@student.edu", "securePass1", "securePass1"));
        assertTrue(dupEmail.getMessage().contains("already registered"));

        User loggedInDiana = authService.login("diana@student.edu", "securePass1", Role.STUDENT);
        assertEquals(diana.getId(), loggedInDiana.getId());
    }

    @Test
    void adminModuleCrudAndStudentDetailsWorkEndToEnd() throws Exception {
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou", Role.ADMIN);
        User alice = authService.login("alice", "student123", Role.STUDENT);
        SessionManager.getInstance().startSession(admin);

        // Create exam with explicit total marks & passing marks
        Exam created = examService.createExam(
                "Networking Basics", "Computer Networks", "OSI & TCP/IP fundamentals",
                25, 100, 40, false, admin.getId());
        assertEquals(100, created.getTotalMarks());
        assertEquals(40, created.getPassingMarks());
        assertFalse(created.isPublished());

        // Add & edit MCQ question
        Question q = questionService.addQuestion(created.getId(),
                "Which layer handles IP routing?", "Data Link", "Network", "Transport", "Session",
                "B", 15, "Layer 3 (Network layer) handles IP routing.");
        questionService.updateQuestion(q,
                "Which OSI layer handles logical addressing and routing?",
                "Data Link", "Network", "Transport", "Session", "B", 20, "Network layer handles IP.");

        Exam afterQuestion = examService.getExamById(created.getId()).orElseThrow();
        assertEquals(20, afterQuestion.getTotalMarks());
        assertEquals(1, afterQuestion.getQuestionCount());

        // Update passing marks and activate (publish), then deactivate
        examService.updateExam(afterQuestion, "Networking Basics", "Computer Networks",
                "Updated description", 30, 20, 10, true);
        assertTrue(examService.getExamById(created.getId()).orElseThrow().isPublished());

        examService.setPublished(created.getId(), false);
        assertFalse(examService.getExamById(created.getId()).orElseThrow().isPublished());

        // Deleting last question keeps exam unpublished and recalculates marks to 0
        questionService.deleteQuestion(q.getId(), created.getId());
        Exam afterDeleteQ = examService.getExamById(created.getId()).orElseThrow();
        assertEquals(0, afterDeleteQ.getTotalMarks());
        assertEquals(0, afterDeleteQ.getQuestionCount());

        // Delete exam
        examService.deleteExam(created.getId());
        assertTrue(examService.getExamById(created.getId()).isEmpty());

        // Verify dashboard KPIs & StudentDetailsDialog construction
        assertTrue(resultService.getAdminStats().getTotalStudents() >= 2);
        if (!GraphicsEnvironment.isHeadless()) {
            SwingUtilities.invokeAndWait(() -> {
                AppTheme.setupLookAndFeel();
                StudentDetailsDialog details = new StudentDetailsDialog(null, alice, resultService);
                details.dispose();
            });
        }
    }

    @Test
    void studentEligibilityRulesOwnershipIsolationAndProfileUpdateWork() throws Exception {
        User alice = authService.login("alice", "student123", Role.STUDENT);
        User bob = authService.login("bob", "student123", Role.STUDENT);
        List<Exam> allExams = examService.getAllExams();

        // Find inactive (draft) exam and single-attempt published exam
        Exam draftExam = allExams.stream().filter(e -> !e.isPublished()).findFirst().orElseThrow();
        Exam singleAttemptExam = allExams.stream()
                .filter(e -> e.isPublished() && !e.isAllowMultipleAttempts())
                .findFirst().orElseThrow();
        Exam multiAttemptExam = allExams.stream()
                .filter(e -> e.isPublished() && e.isAllowMultipleAttempts())
                .findFirst().orElseThrow();

        // 1. Inactive exams cannot be started
        assertThrows(IllegalStateException.class,
                () -> examService.verifyStudentEligibility(draftExam.getId(), alice.getId()));

        // 2. Single-attempt exam blocks duplicate attempt by alice (who has seeded attempt),
        //    while multiple-attempt exam allows retakes
        assertThrows(IllegalStateException.class,
                () -> examService.verifyStudentEligibility(singleAttemptExam.getId(), alice.getId()));
        assertDoesNotThrow(() -> examService.verifyStudentEligibility(multiAttemptExam.getId(), alice.getId()));

        // 3. Ownership isolation: logged in as alice, cannot access bob's results, stats, or profile
        SessionManager.getInstance().startSession(alice);
        assertThrows(SecurityException.class, () -> resultService.getResultsForStudent(bob.getId()));
        assertThrows(SecurityException.class, () -> resultService.getStudentStats(bob.getId()));
        assertThrows(SecurityException.class,
                () -> authService.updateOwnProfile(bob.getId(), "Hacked Name", "hacked@student.edu"));

        SessionManager.getInstance().startSession(bob);
        ExamResult bobResult = resultService.getResultsForStudent(bob.getId()).get(0);
        SessionManager.getInstance().startSession(alice);
        assertThrows(SecurityException.class,
                () -> resultService.getAnswersForStudentResult(bobResult.getId(), alice.getId()));

        // 4. Permitted profile update & duplicate email prevention
        assertThrows(IllegalArgumentException.class,
                () -> authService.updateOwnProfile(alice.getId(), "Alice Updated", "bob@student.edu"));
        User updatedAlice = authService.updateOwnProfile(alice.getId(), "Alice M. Johnson", "alice.new@student.edu");
        assertEquals("Alice M. Johnson", updatedAlice.getFullName());
        assertEquals("alice.new@student.edu", updatedAlice.getEmail());
        assertEquals("Alice M. Johnson", SessionManager.getInstance().requireAuthenticatedUser().getFullName());

        if (!GraphicsEnvironment.isHeadless()) {
            SwingUtilities.invokeAndWait(() -> {
                AppTheme.setupLookAndFeel();
                ExamInstructionsDialog dlg = new ExamInstructionsDialog(
                        null, multiAttemptExam, multiAttemptExam.getQuestionCount());
                dlg.dispose();
            });
        }
    }

    @Test
    void examEnginePreventsTimerResetSecondSubmissionAndPostSubmitEdits() throws Exception {
        Assumptions.assumeFalse(GraphicsEnvironment.isHeadless(), "Skipping Swing exam engine test in headless mode");

        User student = authService.login("alice", "student123", Role.STUDENT);
        // Use a multi-question published exam that alice hasn't exhausted (SQL exam allows multiple attempts)
        Exam exam = examService.getAllExams().stream()
                .filter(e -> e.isPublished() && e.isAllowMultipleAttempts() && e.getQuestionCount() >= 3)
                .findFirst().orElseThrow();
        List<Question> questions = questionService.getQuestionsForExam(exam.getId());
        int beforeResultsCount = resultService.getResultsForStudent(student.getId()).size();

        CountDownLatch submittedLatch = new CountDownLatch(1);
        AtomicReference<ExamSessionFrame> sessionRef = new AtomicReference<>();

        SwingUtilities.invokeAndWait(() -> {
            AppTheme.setupLookAndFeel();
            ExamSessionFrame session = new ExamSessionFrame(
                    null, exam, student, questions, resultService,
                    submittedLatch::countDown, 3, false);
            session.setVisible(true);
            sessionRef.set(session);
        });

        // Wait 1.2s so timer ticks down at least once, then navigate and answer only Q1 (correct) and Q2 (wrong), leaving Q3+ unanswered
        Thread.sleep(1200);
        final int[] remainingAfterWait = new int[1];
        final int[] remainingAfterNav = new int[1];
        SwingUtilities.invokeAndWait(() -> {
            ExamSessionFrame session = sessionRef.get();
            remainingAfterWait[0] = session.getRemainingSeconds();
            session.selectOptionForCurrentQuestion(questions.get(0).getCorrectOption());
            session.navigateToQuestion(1);
            String wrongOpt = "A".equals(questions.get(1).getCorrectOption()) ? "B" : "A";
            session.selectOptionForCurrentQuestion(wrongOpt);
            session.navigateToQuestion(2);
            remainingAfterNav[0] = session.getRemainingSeconds();
        });

        assertTrue(remainingAfterWait[0] < 3, "Countdown timer must tick down");
        assertTrue(remainingAfterNav[0] <= remainingAfterWait[0],
                "Navigating between questions must not reset the countdown timer");

        // Wait for timer to hit 0 and auto-submit
        assertTrue(submittedLatch.await(5, TimeUnit.SECONDS), "Exam must auto-submit when timer hits zero");

        // Attempt post-submission answer mutation and second submission
        SwingUtilities.invokeAndWait(() -> {
            ExamSessionFrame session = sessionRef.get();
            assertTrue(session.isSubmitted());
            String q3Before = session.getSelectedAnswerForQuestion(questions.get(2).getId());
            session.selectOptionForCurrentQuestion(questions.get(2).getCorrectOption());
            assertEquals(q3Before, session.getSelectedAnswerForQuestion(questions.get(2).getId()),
                    "Changing answers after submission must be blocked");
            session.forceSubmitForSessionClose(); // Must NOT submit a second time
            if (session.isDisplayable()) {
                session.dispose();
            }
        });

        List<ExamResult> afterResults = resultService.getResultsForStudent(student.getId());
        assertEquals(beforeResultsCount + 1, afterResults.size(),
                "Second submission must be prevented");

        ExamResult latest = afterResults.get(0);
        assertEquals(questions.get(0).getMarks(), latest.getScore(),
                "Only answered correct question gets marks; unanswered & wrong get 0");
        assertEquals(1, latest.getCorrectCount());
        assertEquals(1, latest.getWrongCount());
        assertEquals(questions.size() - 2, latest.getUnansweredCount());
        assertFalse(latest.isPassed());
        assertEquals(questions.size(),
                resultService.getAnswersForStudentResult(latest.getId(), student.getId()).size());
    }

    @Test
    void studentUsnRegistrationPersistenceLoginAndUniquenessWork() throws Exception {
        // Invalid USN format rejected
        assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudentWithUsn("Invalid Student", "12", "inv@student.edu", "pass1234", "pass1234"));
        assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudentWithUsn("Invalid Space", "1MS 22CS001", "inv2@student.edu", "pass1234", "pass1234"));

        // Register student with lowercase USN -> stored normalized to uppercase in DB
        StudentUser registered = authService.registerStudentWithUsn(
                "Riya Sharma", "1ms22cs099", "riya@student.edu", "securePass1", "securePass1");
        assertTrue(registered.isPersisted());
        assertEquals("1MS22CS099", registered.getUsn());
        assertEquals(Role.STUDENT, registered.getRole());

        // Duplicate USN (case-insensitive) must be rejected
        IllegalArgumentException dupUsn = assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudentWithUsn("Other Student", "1MS22CS099", "other@student.edu", "securePass1", "securePass1"));
        assertTrue(dupUsn.getMessage().contains("already registered"));

        // Student can log in directly using USN (case-insensitive)
        User loggedInByUsn = authService.login("1ms22cs099", "securePass1", Role.STUDENT);
        assertEquals(registered.getId(), loggedInByUsn.getId());
        assertEquals("1MS22CS099", loggedInByUsn.getUsn());

        // Seeded student alice can also log in using her seeded USN
        User aliceByUsn = authService.login("1MS22CS001", "student123", Role.STUDENT);
        assertEquals("alice", aliceByUsn.getUsername());

        // Profile update enforces USN uniqueness across users
        SessionManager.getInstance().startSession(registered);
        assertThrows(IllegalArgumentException.class, () ->
                authService.updateOwnProfile(registered.getId(), "Riya Sharma", "riya@student.edu", "1MS22CS001"));

        User updated = authService.updateOwnProfile(
                registered.getId(), "Riya S.", "riya@student.edu", "1ms22cs100");
        assertEquals("1MS22CS100", updated.getUsn());
        User relogin = authService.login("1MS22CS100", "securePass1", Role.STUDENT);
        assertEquals(registered.getId(), relogin.getId());
    }

    @Test
    void onlyAuthorizedAdministrationGmailsArePermitted() throws Exception {
        for (String email : List.of(
                "meghan.dc19@gmail.com",
                "trishulbyneravana123@gmail.com",
                "adithyapy23@gmail.com")) {
            User admin = authService.login(email, "J@va4all0fyou");
            assertEquals(Role.ADMIN, admin.getRole());
            assertTrue(admin.canManageExams());
            authService.logout();
        }

        // Unauthorized email cannot be created as ADMIN
        assertThrows(IllegalArgumentException.class, () ->
                authService.createUser("Rogue Admin", "rogue_admin", "rogue@gmail.com",
                        "pass1234", "pass1234", Role.ADMIN));

        // Reserved admin Gmail cannot be registered as STUDENT
        assertThrows(IllegalArgumentException.class, () ->
                authService.registerStudentWithUsn("Test", "1MS22CS999", "meghan.dc19@gmail.com",
                        "pass1234", "pass1234"));

        // Legacy admin account is no longer permitted
        assertThrows(IllegalArgumentException.class, () ->
                authService.login("admin@examportal.edu", "admin123", Role.ADMIN));
    }

    @Test
    void submitExamValidatesOptionsClampsDurationAndUsesAuthoritativeDbQuestions() throws Exception {
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou");
        User student = authService.login("alice", "student123");

        Exam created = examService.createExam(
                "Backend Validation Exam", "Security", "Validates options and duration bounds",
                10, 10, false, admin.getId());
        Question q1 = questionService.addQuestion(created.getId(),
                "Select option B.", "Opt A", "Opt B", "Opt C", "Opt D", "B", 10, "B is correct.");
        Question q2 = questionService.addQuestion(created.getId(),
                "Select option C.", "Opt A", "Opt B", "Opt C", "Opt D", "C", 10, "C is correct.");
        examService.setPublished(created.getId(), true);

        Exam published = examService.getExamById(created.getId()).orElseThrow();
        List<Question> dbQuestions = questionService.getQuestionsForExam(created.getId());

        // Tamper local exam passingMarks & pass an invalid option "Z" plus negative/oversized duration
        Exam spoofedLocal = new Exam();
        spoofedLocal.setId(published.getId());
        spoofedLocal.setPassingMarks(0);
        spoofedLocal.setDurationMinutes(10);

        Map<Integer, String> selected = new HashMap<>();
        selected.put(q1.getId(), " b "); // valid, lowercase with spaces -> normalized to B
        selected.put(q2.getId(), "Z");   // invalid -> treated as unanswered

        ExamResult saved = resultService.submitExam(spoofedLocal, student, dbQuestions, selected, 99999);
        assertEquals(10, saved.getScore());
        assertEquals(20, saved.getTotalMarks());
        assertEquals(10, saved.getPassingMarks()); // authoritative DB passing marks preserved
        assertEquals(600, saved.getTimeTakenSeconds()); // clamped to 10 min * 60
        assertEquals(1, saved.getCorrectCount());
        assertEquals(0, saved.getWrongCount());
        assertEquals(1, saved.getUnansweredCount());

        List<StudentAnswer> stored = resultService.getAnswersForResult(saved.getId());
        StudentAnswer q2Ans = stored.stream().filter(a -> a.getQuestionId() == q2.getId()).findFirst().orElseThrow();
        assertNull(q2Ans.getSelectedOption());
    }

    @Test
    void mindArenaGeneratesValidSudokusPersistsScoresAndEnforcesAntiCheat() throws Exception {
        User admin = authService.login("trishulbyneravana123@gmail.com", "J@va4all0fyou");
        User student = authService.login("alice", "student123");
        MindArenaService arena = new MindArenaService();

        // 4x4 & 6x6 Sudoku generation + validation
        MindArenaService.SudokuPuzzle p4 = arena.generateSudoku(4, "MEDIUM", 42L);
        assertEquals(4, p4.gridSize());
        assertTrue(arena.validateCompletedSudoku(p4.solution(), p4.puzzle()));
        int[][] broken4 = new int[4][4];
        assertFalse(arena.validateCompletedSudoku(broken4, p4.puzzle()));

        MindArenaService.SudokuPuzzle p6 = arena.generateSudoku(6, "HARD", 99L);
        assertEquals(6, p6.gridSize());
        assertTrue(arena.validateCompletedSudoku(p6.solution(), p6.puzzle()));

        // Anti-guess gate: < 25% accuracy and incomplete returns 0 score
        assertEquals(0, arena.calculateValidatedScore(1, 10, 8, 20, "EASY", false));

        // Admin cannot record student attempts
        assertThrows(SecurityException.class, () ->
                arena.recordValidatedAttempt(admin, "sudoku", "EASY", false, true, 6, 6, 0, 25));

        // Persist valid run and verify student + admin queries
        var saved = arena.recordValidatedAttempt(student, "sudoku", "MEDIUM", true, true,
                p4.blankCount(), p4.blankCount(), 0, 18);
        assertTrue(saved.getScore() > 0);
        assertTrue(saved.getXpEarned() > 0);

        Map<String, Integer> stuStats = arena.getStudentSummary(student.getId());
        assertTrue(stuStats.get("gamesPlayed") >= 1);
        assertTrue(stuStats.get("currentStreak") >= 1);
        assertFalse(arena.getLeaderboard().isEmpty());
        assertTrue((int) arena.getAdminSummary().get("totalPlays") >= 1);
    }
}
