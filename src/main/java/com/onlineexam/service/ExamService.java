package com.onlineexam.service;

import com.onlineexam.dao.ExamDao;
import com.onlineexam.dao.QuestionDao;
import com.onlineexam.dao.ResultDao;
import com.onlineexam.model.Exam;

import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Business logic for creating, updating, publishing, and deleting examinations.
 */
public class ExamService {
    private final ExamDao examDao;
    private final ResultDao resultDao;
    private final QuestionDao questionDao;

    public ExamService() {
        this(new ExamDao(), new ResultDao(), new QuestionDao());
    }

    public ExamService(ExamDao examDao) {
        this(examDao, new ResultDao(), new QuestionDao());
    }

    public ExamService(ExamDao examDao, ResultDao resultDao) {
        this(examDao, resultDao, new QuestionDao());
    }

    public ExamService(ExamDao examDao, ResultDao resultDao, QuestionDao questionDao) {
        this.examDao = examDao;
        this.resultDao = resultDao;
        this.questionDao = questionDao;
    }

    public List<Exam> getAllExams() throws SQLException {
        return examDao.findAll();
    }

    public List<Exam> getPublishedExams() throws SQLException {
        return examDao.findPublished();
    }

    public Optional<Exam> getExamById(int examId) throws SQLException {
        return examDao.findById(examId);
    }

    public Exam createExam(String title, String subject, String description,
                           int durationMinutes, int passingMarks, boolean published,
                           int createdBy) throws SQLException {
        return createExam(title, subject, description, durationMinutes, 0, passingMarks, published, createdBy);
    }

    public Exam createExam(String title, String subject, String description,
                           int durationMinutes, int totalMarks, int passingMarks, boolean published,
                           int createdBy) throws SQLException {
        return createExam(title, subject, description, durationMinutes, totalMarks, passingMarks,
                published, true, createdBy);
    }

    public Exam createExam(String title, String subject, String description,
                           int durationMinutes, int totalMarks, int passingMarks, boolean published,
                           boolean allowMultipleAttempts, int createdBy) throws SQLException {
        return createExam(title, subject, description, durationMinutes, totalMarks, passingMarks,
                published, allowMultipleAttempts, null, null, createdBy);
    }

    public Exam createExam(String title, String subject, String description,
                           int durationMinutes, int totalMarks, int passingMarks, boolean published,
                           boolean allowMultipleAttempts, LocalDateTime startsAt, LocalDateTime endsAt,
                           int createdBy) throws SQLException {
        String cleanTitle = ValidationService.requireNonBlank(title, "Exam Title", 3, 120);
        String cleanSubject = ValidationService.requireNonBlank(subject, "Subject", 2, 80);
        String cleanDesc = description == null ? "" : description.trim();
        if (cleanDesc.length() > 500) {
            throw new IllegalArgumentException("Description must not exceed 500 characters.");
        }
        if (durationMinutes < 1 || durationMinutes > 300) {
            throw new IllegalArgumentException("Duration must be between 1 and 300 minutes.");
        }
        if (totalMarks < 0) {
            throw new IllegalArgumentException("Total marks cannot be negative.");
        }
        if (passingMarks < 0) {
            throw new IllegalArgumentException("Passing marks cannot be negative.");
        }
        if (totalMarks > 0 && passingMarks > totalMarks) {
            throw new IllegalArgumentException(
                    "Passing marks (" + passingMarks + ") cannot exceed total marks (" + totalMarks + ").");
        }
        if (startsAt != null && endsAt != null && !startsAt.isBefore(endsAt)) {
            throw new IllegalArgumentException("Scheduled start time must be earlier than end time.");
        }

        Exam exam = new Exam();
        exam.setTitle(cleanTitle);
        exam.setSubject(cleanSubject);
        exam.setDescription(cleanDesc);
        exam.setDurationMinutes(durationMinutes);
        exam.setTotalMarks(totalMarks);
        exam.setPassingMarks(passingMarks);
        // New exam starts unpublished until it has questions; caller can publish after adding questions
        exam.setPublished(false);
        exam.setAllowMultipleAttempts(allowMultipleAttempts);
        exam.setStartsAt(startsAt);
        exam.setEndsAt(endsAt);
        exam.setCreatedBy(createdBy);
        Exam created = examDao.create(exam);

        if (published) {
            throw new IllegalArgumentException("Exam saved as Draft. Add at least one question before publishing.");
        }
        return created;
    }

    public void updateExam(Exam existing, String title, String subject, String description,
                           int durationMinutes, int passingMarks, boolean published) throws SQLException {
        Exam latest = examDao.findById(existing.getId())
                .orElseThrow(() -> new IllegalArgumentException("Exam no longer exists."));
        updateExam(latest, title, subject, description, durationMinutes,
                latest.getTotalMarks(), passingMarks, published, latest.isAllowMultipleAttempts());
    }

    public void updateExam(Exam existing, String title, String subject, String description,
                           int durationMinutes, int totalMarks, int passingMarks, boolean published) throws SQLException {
        Exam latest = examDao.findById(existing.getId())
                .orElseThrow(() -> new IllegalArgumentException("Exam no longer exists."));
        updateExam(latest, title, subject, description, durationMinutes,
                totalMarks, passingMarks, published, latest.isAllowMultipleAttempts());
    }

    public void updateExam(Exam existing, String title, String subject, String description,
                           int durationMinutes, int totalMarks, int passingMarks,
                           boolean published, boolean allowMultipleAttempts) throws SQLException {
        updateExam(existing, title, subject, description, durationMinutes, totalMarks, passingMarks,
                published, allowMultipleAttempts, existing.getStartsAt(), existing.getEndsAt());
    }

    public void updateExam(Exam existing, String title, String subject, String description,
                           int durationMinutes, int totalMarks, int passingMarks,
                           boolean published, boolean allowMultipleAttempts,
                           LocalDateTime startsAt, LocalDateTime endsAt) throws SQLException {
        String cleanTitle = ValidationService.requireNonBlank(title, "Exam Title", 3, 120);
        String cleanSubject = ValidationService.requireNonBlank(subject, "Subject", 2, 80);
        String cleanDesc = description == null ? "" : description.trim();
        if (cleanDesc.length() > 500) {
            throw new IllegalArgumentException("Description must not exceed 500 characters.");
        }
        if (durationMinutes < 1 || durationMinutes > 300) {
            throw new IllegalArgumentException("Duration must be between 1 and 300 minutes.");
        }
        if (totalMarks < 0) {
            throw new IllegalArgumentException("Total marks cannot be negative.");
        }
        if (passingMarks < 0) {
            throw new IllegalArgumentException("Passing marks cannot be negative.");
        }
        if (startsAt != null && endsAt != null && !startsAt.isBefore(endsAt)) {
            throw new IllegalArgumentException("Scheduled start time must be earlier than end time.");
        }

        Exam latest = examDao.findById(existing.getId())
                .orElseThrow(() -> new IllegalArgumentException("Exam no longer exists."));
        if (published && latest.getQuestionCount() <= 0) {
            throw new IllegalArgumentException("Cannot publish an exam with zero questions.");
        }
        int resolvedTotalMarks = latest.getQuestionCount() > 0 ? latest.getTotalMarks() : totalMarks;
        if (resolvedTotalMarks > 0 && passingMarks > resolvedTotalMarks) {
            throw new IllegalArgumentException(
                    "Passing marks (" + passingMarks + ") cannot exceed total marks (" + resolvedTotalMarks + ").");
        }

        latest.setTitle(cleanTitle);
        latest.setSubject(cleanSubject);
        latest.setDescription(cleanDesc);
        latest.setDurationMinutes(durationMinutes);
        latest.setTotalMarks(resolvedTotalMarks);
        latest.setPassingMarks(passingMarks);
        latest.setPublished(published);
        latest.setAllowMultipleAttempts(allowMultipleAttempts);
        latest.setStartsAt(startsAt);
        latest.setEndsAt(endsAt);
        examDao.update(latest);
    }

    public Exam manageExamMarks(int examId, Integer marksPerQuestion, int passingMarks) throws SQLException {
        Exam latest = examDao.findById(examId)
                .orElseThrow(() -> new IllegalArgumentException("Exam not found."));
        if (passingMarks < 0) {
            throw new IllegalArgumentException("Passing marks cannot be negative.");
        }
        if (marksPerQuestion != null) {
            if (marksPerQuestion < 1 || marksPerQuestion > 100) {
                throw new IllegalArgumentException("Marks per question must be between 1 and 100.");
            }
            if (latest.getQuestionCount() > 0) {
                int newTotal = latest.getQuestionCount() * marksPerQuestion;
                if (passingMarks > newTotal) {
                    throw new IllegalArgumentException(
                            "Passing marks (" + passingMarks + ") cannot exceed new total marks (" + newTotal + ").");
                }
                questionDao.updateMarksForExam(examId, marksPerQuestion);
                examDao.recalculateTotalMarks(examId);
            }
        }
        Exam refreshed = examDao.findById(examId)
                .orElseThrow(() -> new IllegalArgumentException("Exam not found."));
        if (refreshed.getTotalMarks() > 0 && passingMarks > refreshed.getTotalMarks()) {
            throw new IllegalArgumentException(
                    "Passing marks (" + passingMarks + ") cannot exceed total marks (" + refreshed.getTotalMarks() + ").");
        }
        refreshed.setPassingMarks(passingMarks);
        examDao.update(refreshed);
        return examDao.findById(examId).orElse(refreshed);
    }

    public Exam verifyStudentEligibility(int examId, int studentId) throws SQLException {
        Exam exam = examDao.findById(examId)
                .orElseThrow(() -> new IllegalArgumentException("Examination not found."));
        if (!exam.isPublished()) {
            throw new IllegalStateException("This examination is currently inactive and cannot be started.");
        }
        LocalDateTime now = LocalDateTime.now();
        if (exam.getStartsAt() != null && now.isBefore(exam.getStartsAt())) {
            throw new IllegalStateException("This examination is upcoming and opens at " + exam.getStartsAt() + ".");
        }
        if (exam.getEndsAt() != null && now.isAfter(exam.getEndsAt())) {
            throw new IllegalStateException("This examination window closed at " + exam.getEndsAt() + ".");
        }
        if (exam.getQuestionCount() <= 0) {
            throw new IllegalStateException("This examination currently has no questions.");
        }
        if (!exam.isAllowMultipleAttempts() && resultDao.hasStudentAttemptedExam(studentId, examId)) {
            throw new IllegalStateException(
                    "This examination allows only one attempt, and you have already completed it.");
        }
        return exam;
    }

    public void setPublished(int examId, boolean publish) throws SQLException {
        Exam exam = examDao.findById(examId)
                .orElseThrow(() -> new IllegalArgumentException("Exam not found."));
        if (publish) {
            if (exam.getQuestionCount() <= 0) {
                throw new IllegalArgumentException("Add at least one question before publishing this exam.");
            }
            if (exam.getPassingMarks() > exam.getTotalMarks()) {
                throw new IllegalArgumentException(
                        "Passing marks (" + exam.getPassingMarks() + ") exceed total marks (" + exam.getTotalMarks() + ").");
            }
        }
        examDao.updatePublishStatus(examId, publish);
    }

    public void deleteExam(int examId) throws SQLException {
        examDao.delete(examId);
    }
}
