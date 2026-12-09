package com.onlineexam.model;

/**
 * Represents a student's selected option for a specific question within an exam result.
 */
public class StudentAnswer extends BaseEntity {
    private int resultId;
    private int questionId;
    private String selectedOption;
    private boolean correct;

    // Optional enriched question details for answer review dialogs
    private Question question;

    public StudentAnswer() {
        super();
    }

    public StudentAnswer(int resultId, int questionId, String selectedOption, boolean correct) {
        super();
        this.resultId = resultId;
        this.questionId = questionId;
        this.selectedOption = selectedOption;
        this.correct = correct;
    }

    public int getResultId() {
        return resultId;
    }

    public void setResultId(int resultId) {
        this.resultId = resultId;
    }

    public int getQuestionId() {
        return questionId;
    }

    public void setQuestionId(int questionId) {
        this.questionId = questionId;
    }

    public String getSelectedOption() {
        return selectedOption;
    }

    public void setSelectedOption(String selectedOption) {
        this.selectedOption = selectedOption;
    }

    public boolean isCorrect() {
        return correct;
    }

    public void setCorrect(boolean correct) {
        this.correct = correct;
    }

    public Question getQuestion() {
        return question;
    }

    public void setQuestion(Question question) {
        this.question = question;
    }
}
