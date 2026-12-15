package com.onlineexam.service;

import com.onlineexam.dao.ExamDao;
import com.onlineexam.dao.QuestionDao;
import com.onlineexam.dao.ResultDao;
import com.onlineexam.model.DashboardStats;
import com.onlineexam.model.Exam;
import com.onlineexam.model.ExamResult;
import com.onlineexam.model.Question;
import com.onlineexam.model.Role;
import com.onlineexam.model.StudentAnswer;
import com.onlineexam.model.User;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * Evaluates exam submissions, computes analytics, and exports result reports.
 */
public class ResultService {
    private static final DateTimeFormatter CSV_DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private final ResultDao resultDao;
    private final ExamDao examDao;
    private final QuestionDao questionDao;

    public ResultService() {
        this(new ResultDao(), new ExamDao(), new QuestionDao());
    }

    public ResultService(ResultDao resultDao) {
        this(resultDao, new ExamDao(), new QuestionDao());
    }

    public ResultService(ResultDao resultDao, ExamDao examDao) {
        this(resultDao, examDao, new QuestionDao());
    }

    public ResultService(ResultDao resultDao, ExamDao examDao, QuestionDao questionDao) {
        this.resultDao = resultDao;
        this.examDao = examDao;
        this.questionDao = questionDao;
    }

    public synchronized ExamResult submitExam(Exam exam, User student, List<Question> questions,
                                              Map<Integer, String> selectedOptions, int timeTakenSeconds) throws SQLException {
        if (exam == null || student == null) {
            throw new IllegalArgumentException("Exam and student details are required for submission.");
        }
        enforceStudentOwnership(student.getId());

        Exam latestExam = examDao.findById(exam.getId())
                .orElseThrow(() -> new IllegalStateException("Examination no longer exists."));
        if (!latestExam.isPublished()) {
            throw new IllegalStateException("Cannot submit an inactive examination.");
        }
        LocalDateTime now = LocalDateTime.now();
        if (latestExam.getStartsAt() != null && now.isBefore(latestExam.getStartsAt())) {
            throw new IllegalStateException("Cannot submit an examination before its scheduled start time.");
        }
        if (!latestExam.isAllowMultipleAttempts()
                && resultDao.hasStudentAttemptedExam(student.getId(), latestExam.getId())) {
            throw new IllegalStateException("Duplicate attempt blocked: this examination allows only one attempt.");
        }

        List<Question> dbQuestions = questionDao.findByExamId(latestExam.getId());
        List<Question> authoritativeQuestions = (dbQuestions != null && !dbQuestions.isEmpty()) ? dbQuestions : questions;
        if (authoritativeQuestions == null || authoritativeQuestions.isEmpty()) {
            throw new IllegalStateException("Cannot submit an exam with no questions.");
        }

        Map<Integer, String> safeSelections = selectedOptions != null ? selectedOptions : Collections.emptyMap();
        int maxDurationSec = Math.max(0, latestExam.getDurationMinutes() * 60);
        int boundedTimeTaken = maxDurationSec > 0
                ? Math.min(maxDurationSec, Math.max(0, timeTakenSeconds))
                : Math.max(0, timeTakenSeconds);

        int score = 0;
        int totalMarks = 0;
        int correctCount = 0;
        int wrongCount = 0;
        int unansweredCount = 0;

        List<StudentAnswer> answerRecords = new ArrayList<>();
        for (Question q : authoritativeQuestions) {
            totalMarks += q.getMarks();
            String normalized = normalizeOption(safeSelections.get(q.getId()));
            if (normalized == null) {
                unansweredCount++;
                StudentAnswer sa = new StudentAnswer(0, q.getId(), null, false);
                sa.setQuestion(q);
                answerRecords.add(sa);
            } else {
                boolean isCorrect = normalized.equals(q.getCorrectOption());
                if (isCorrect) {
                    correctCount++;
                    score += q.getMarks();
                } else {
                    wrongCount++;
                }
                StudentAnswer sa = new StudentAnswer(0, q.getId(), normalized, isCorrect);
                sa.setQuestion(q);
                answerRecords.add(sa);
            }
        }

        double percentage = totalMarks > 0 ? Math.round((score * 10000.0) / totalMarks) / 100.0 : 0.0;
        boolean passed = score >= latestExam.getPassingMarks();

        ExamResult result = new ExamResult();
        result.setExamId(latestExam.getId());
        result.setStudentId(student.getId());
        result.setScore(score);
        result.setTotalMarks(totalMarks);
        result.setPercentage(percentage);
        result.setCorrectCount(correctCount);
        result.setWrongCount(wrongCount);
        result.setUnansweredCount(unansweredCount);
        result.setPassed(passed);
        result.setTimeTakenSeconds(boundedTimeTaken);
        result.setSubmittedAt(LocalDateTime.now());
        result.setExamTitle(latestExam.getTitle());
        result.setSubject(latestExam.getSubject());
        result.setPassingMarks(latestExam.getPassingMarks());
        result.setStudentName(student.getFullName());
        result.setStudentUsername(student.getUsername());
        result.setStudentUsn(student.getUsn());

        return resultDao.saveResultWithAnswers(result, answerRecords);
    }

    private String normalizeOption(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim().toUpperCase();
        return ("A".equals(trimmed) || "B".equals(trimmed) || "C".equals(trimmed) || "D".equals(trimmed))
                ? trimmed
                : null;
    }

    public List<ExamResult> getAllResults() throws SQLException {
        return resultDao.findAllDetailed();
    }

    public List<ExamResult> getResultsForStudent(int studentId) throws SQLException {
        enforceStudentOwnership(studentId);
        return resultDao.findByStudentId(studentId);
    }

    public List<StudentAnswer> getAnswersForResult(int resultId) throws SQLException {
        return resultDao.findAnswersByResultId(resultId);
    }

    public List<StudentAnswer> getAnswersForStudentResult(int resultId, int studentId) throws SQLException {
        enforceStudentOwnership(studentId);
        resultDao.findByIdAndStudentId(resultId, studentId)
                .orElseThrow(() -> new SecurityException("Access denied: Result does not belong to this student."));
        return resultDao.findAnswersByResultId(resultId);
    }

    private void enforceStudentOwnership(int targetStudentId) {
        SessionManager session = SessionManager.getInstance();
        if (session.isAuthenticated() && session.hasRole(Role.STUDENT)) {
            int currentId = session.requireAuthenticatedUser().getId();
            if (currentId != targetStudentId) {
                throw new SecurityException("Access denied: Students can only access their own records.");
            }
        }
    }

    public DashboardStats getAdminStats() throws SQLException {
        return resultDao.getAdminDashboardStats();
    }

    public DashboardStats getStudentStats(int studentId) throws SQLException {
        enforceStudentOwnership(studentId);
        return resultDao.getStudentStats(studentId);
    }

    public void exportResultsToCsv(List<ExamResult> results, Path outputPath) throws IOException {
        try (BufferedWriter writer = Files.newBufferedWriter(outputPath, StandardCharsets.UTF_8)) {
            writer.write("Result ID,Student Name,USN,Username,Exam Title,Subject,Score,Total Marks,Percentage,Status,Correct,Wrong,Unanswered,Time Taken,Submitted At");
            writer.newLine();
            for (ExamResult r : results) {
                writer.write(String.format("%d,%s,%s,%s,%s,%s,%d,%d,%.2f%%,%s,%d,%d,%d,%s,%s",
                        r.getId(),
                        escapeCsv(r.getStudentName()),
                        escapeCsv(r.getStudentUsn()),
                        escapeCsv(r.getStudentUsername()),
                        escapeCsv(r.getExamTitle()),
                        escapeCsv(r.getSubject()),
                        r.getScore(),
                        r.getTotalMarks(),
                        r.getPercentage(),
                        r.isPassed() ? "PASSED" : "FAILED",
                        r.getCorrectCount(),
                        r.getWrongCount(),
                        r.getUnansweredCount(),
                        r.getFormattedTimeTaken(),
                        r.getSubmittedAt() != null ? r.getSubmittedAt().format(CSV_DATE_FMT) : ""));
                writer.newLine();
            }
        }
    }

    private String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        String safe = value;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                safe = "'" + safe;
            }
        }
        String escaped = safe.replace("\"", "\"\"");
        return "\"" + escaped + "\"";
    }
}
