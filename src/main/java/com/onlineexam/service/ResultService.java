package com.onlineexam.service;

import com.onlineexam.dao.ExamDao;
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
import java.util.List;
import java.util.Map;

/**
 * Evaluates exam submissions, computes analytics, and exports result reports.
 */
public class ResultService {
    private static final DateTimeFormatter CSV_DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private final ResultDao resultDao;
    private final ExamDao examDao;

    public ResultService() {
        this(new ResultDao(), new ExamDao());
    }

    public ResultService(ResultDao resultDao) {
        this(resultDao, new ExamDao());
    }

    public ResultService(ResultDao resultDao, ExamDao examDao) {
        this.resultDao = resultDao;
        this.examDao = examDao;
    }

    public synchronized ExamResult submitExam(Exam exam, User student, List<Question> questions,
                                              Map<Integer, String> selectedOptions, int timeTakenSeconds) throws SQLException {
        if (questions == null || questions.isEmpty()) {
            throw new IllegalStateException("Cannot submit an exam with no questions.");
        }
        enforceStudentOwnership(student.getId());

        Exam latestExam = examDao.findById(exam.getId()).orElse(exam);
        if (!latestExam.isPublished()) {
            throw new IllegalStateException("Cannot submit an inactive examination.");
        }
        if (!latestExam.isAllowMultipleAttempts()
                && resultDao.hasStudentAttemptedExam(student.getId(), latestExam.getId())) {
            throw new IllegalStateException("Duplicate attempt blocked: this examination allows only one attempt.");
        }

        int score = 0;
        int totalMarks = 0;
        int correctCount = 0;
        int wrongCount = 0;
        int unansweredCount = 0;

        List<StudentAnswer> answerRecords = new ArrayList<>();
        for (Question q : questions) {
            totalMarks += q.getMarks();
            String selected = selectedOptions.get(q.getId());
            if (selected == null || selected.isBlank()) {
                unansweredCount++;
                StudentAnswer sa = new StudentAnswer(0, q.getId(), null, false);
                sa.setQuestion(q);
                answerRecords.add(sa);
            } else {
                String normalized = selected.trim().toUpperCase();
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
        boolean passed = score >= exam.getPassingMarks();

        ExamResult result = new ExamResult();
        result.setExamId(exam.getId());
        result.setStudentId(student.getId());
        result.setScore(score);
        result.setTotalMarks(totalMarks);
        result.setPercentage(percentage);
        result.setCorrectCount(correctCount);
        result.setWrongCount(wrongCount);
        result.setUnansweredCount(unansweredCount);
        result.setPassed(passed);
        result.setTimeTakenSeconds(Math.max(0, timeTakenSeconds));
        result.setSubmittedAt(LocalDateTime.now());
        result.setExamTitle(exam.getTitle());
        result.setSubject(exam.getSubject());
        result.setPassingMarks(exam.getPassingMarks());
        result.setStudentName(student.getFullName());
        result.setStudentUsername(student.getUsername());
        result.setStudentUsn(student.getUsn());

        return resultDao.saveResultWithAnswers(result, answerRecords);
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
