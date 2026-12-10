# Online Examination System

A modern desktop **Online Examination System** built with **Java 17**, **Java Swing**, **FlatLaf**, **Maven**, **JDBC**, and **SQLite**.

## Tech Stack
- **Language:** Java 17
- **GUI:** Java Swing + FlatLaf (custom Navy Blue, White, and Light Blue theme)
- **Database:** SQLite (`data/online_exam.db`, auto-created & seeded on first launch)
- **Data Access:** JDBC with `PreparedStatement` and transactional submissions
- **Security:** Salted `PBKDF2WithHmacSHA256` password hashing
- **Build:** Apache Maven

## Project Structure
```text
src/main/java/com/onlineexam/
├── App.java                     # Application entry point
├── db/                          # SQLite connection manager, schema, sample seeder
├── model/                       # OOP entities (BaseEntity, User, AdminUser, StudentUser, Exam, Question, ExamResult, StudentAnswer)
├── dao/                         # JDBC PreparedStatement DAOs
├── service/                     # Validation, password hashing, auth, exam, question, result services
└── ui/
    ├── AppNavigator.java
    ├── theme/                   # Navy/White/Light-Blue theme & FlatLaf setup
    ├── components/              # RoundedPanel, RoundedButton, StatCard, ModernTable, SidebarNavPanel
    ├── auth/                    # Separate LoginFrame & RegisterFrame
    ├── shared/                  # ResultDetailDialog (question-by-question answer review)
    ├── admin/                   # AdminDashboardFrame & management panels
    └── student/                 # StudentDashboardFrame, AvailableExamsPanel, ExamSessionFrame
```

## Default Demo Credentials (Auto-Seeded on First Launch)
| Role | Username | Email | Password |
|---|---|---|---|
| **Administrator** | `meghan_admin` | `meghan.dc19@gmail.com` | *(preset admin password)* |
| **Administrator** | `trishul_admin` | `trishulbyneravana123@gmail.com` | *(preset admin password)* |
| **Administrator** | `adithya_admin` | `adithyapy23@gmail.com` | *(preset admin password)* |
| **Student 1** | `alice` (`1MS22CS001`) | `alice@student.edu` | `student123` |
| **Student 2** | `bob` (`1MS22CS002`) | `bob@student.edu` | `student123` |

## Authentication & Session Features
- **Role-Based Login:** Separate Admin & Student routing with optional explicit role enforcement (`Auto-Detect`, `Student`, `Administrator`).
- **Student Registration:** Dedicated registration form (`RegisterFrame`) supporting Full Name, Email, optional Username, Password, and Confirm Password with duplicate email/username prevention.
- **Security:** Salted `PBKDF2WithHmacSHA256` password hashing (`PasswordHasher`) and parameterized SQLite queries (`PreparedStatement`).
- **Session Management:** Centralized `SessionManager` tracking authenticated user, session ID, login timestamp, role guards, and clean logout state clearing.

## Running with Maven
```bash
mvn test
mvn exec:java
node script.js

```
Or build and run the shaded executable JAR:
```bash
mvn package
java -jar target/online-examination-system-1.0.0.jar
```
