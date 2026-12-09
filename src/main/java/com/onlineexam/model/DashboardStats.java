package com.onlineexam.model;

/**
 * Aggregated metrics displayed on Admin and Student overview dashboards.
 */
public class DashboardStats {
    private int totalExams;
    private int publishedExams;
    private int totalQuestions;
    private int totalStudents;
    private int totalSubmissions;
    private double averagePercentage;
    private double passRatePercentage;

    public int getTotalExams() {
        return totalExams;
    }

    public void setTotalExams(int totalExams) {
        this.totalExams = totalExams;
    }

    public int getPublishedExams() {
        return publishedExams;
    }

    public void setPublishedExams(int publishedExams) {
        this.publishedExams = publishedExams;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public void setTotalQuestions(int totalQuestions) {
        this.totalQuestions = totalQuestions;
    }

    public int getTotalStudents() {
        return totalStudents;
    }

    public void setTotalStudents(int totalStudents) {
        this.totalStudents = totalStudents;
    }

    public int getTotalSubmissions() {
        return totalSubmissions;
    }

    public void setTotalSubmissions(int totalSubmissions) {
        this.totalSubmissions = totalSubmissions;
    }

    public double getAveragePercentage() {
        return averagePercentage;
    }

    public void setAveragePercentage(double averagePercentage) {
        this.averagePercentage = averagePercentage;
    }

    public double getPassRatePercentage() {
        return passRatePercentage;
    }

    public void setPassRatePercentage(double passRatePercentage) {
        this.passRatePercentage = passRatePercentage;
    }
}
