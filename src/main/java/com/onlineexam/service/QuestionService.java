package com.onlineexam.service;

import com.onlineexam.dao.ExamDao;
import com.onlineexam.dao.QuestionDao;
import com.onlineexam.model.Question;

import java.sql.SQLException;
import java.util.List;

/**
 * Business logic for managing exam questions and synchronizing exam total marks.
 */
public class QuestionService {
    private final QuestionDao questionDao;
    private final ExamDao examDao;

    public QuestionService() {
        this(new QuestionDao(), new ExamDao());
    }

    public QuestionService(QuestionDao questionDao, ExamDao examDao) {
        this.questionDao = questionDao;
        this.examDao = examDao;
    }

    public List<Question> getQuestionsForExam(int examId) throws SQLException {
        return questionDao.findByExamId(examId);
    }

    public Question addQuestion(int examId, String questionText,
                                String optionA, String optionB, String optionC, String optionD,
                                String correctOption, int marks, String explanation) throws SQLException {
        Question q = buildValidatedQuestion(examId, questionText, optionA, optionB, optionC, optionD,
                correctOption, marks, explanation);
        Question created = questionDao.create(q);
        examDao.recalculateTotalMarks(examId);
        return created;
    }

    public void updateQuestion(Question existing, String questionText,
                               String optionA, String optionB, String optionC, String optionD,
                               String correctOption, int marks, String explanation) throws SQLException {
        Question validated = buildValidatedQuestion(existing.getExamId(), questionText,
                optionA, optionB, optionC, optionD, correctOption, marks, explanation);
        validated.setId(existing.getId());
        questionDao.update(validated);
        examDao.recalculateTotalMarks(existing.getExamId());
    }

    public void deleteQuestion(int questionId, int examId) throws SQLException {
        questionDao.delete(questionId);
        examDao.recalculateTotalMarks(examId);
        examDao.findById(examId).ifPresent(exam -> {
            if (exam.isPublished() && (exam.getQuestionCount() == 0 || exam.getPassingMarks() > exam.getTotalMarks())) {
                try {
                    examDao.updatePublishStatus(examId, false);
                } catch (SQLException ignored) {
                    // Best-effort unpublish guard
                }
            }
        });
    }

    private Question buildValidatedQuestion(int examId, String questionText,
                                            String optionA, String optionB, String optionC, String optionD,
                                            String correctOption, int marks, String explanation) {
        if (examId <= 0) {
            throw new IllegalArgumentException("Please select a valid exam.");
        }
        String cleanText = ValidationService.requireNonBlank(questionText, "Question Text", 5, 1000);
        String cleanA = ValidationService.requireNonBlank(optionA, "Option A", 1, 300);
        String cleanB = ValidationService.requireNonBlank(optionB, "Option B", 1, 300);
        String cleanC = ValidationService.requireNonBlank(optionC, "Option C", 1, 300);
        String cleanD = ValidationService.requireNonBlank(optionD, "Option D", 1, 300);
        String cleanCorrect = ValidationService.validateCorrectOption(correctOption);
        if (marks < 1 || marks > 100) {
            throw new IllegalArgumentException("Marks per question must be between 1 and 100.");
        }
        String cleanExplanation = explanation == null ? "" : explanation.trim();
        if (cleanExplanation.length() > 500) {
            throw new IllegalArgumentException("Explanation must not exceed 500 characters.");
        }

        Question q = new Question();
        q.setExamId(examId);
        q.setQuestionText(cleanText);
        q.setOptionA(cleanA);
        q.setOptionB(cleanB);
        q.setOptionC(cleanC);
        q.setOptionD(cleanD);
        q.setCorrectOption(cleanCorrect);
        q.setMarks(marks);
        q.setExplanation(cleanExplanation);
        return q;
    }
}
