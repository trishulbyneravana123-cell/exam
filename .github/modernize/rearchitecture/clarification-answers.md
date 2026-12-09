---
schema: clarification-answers/v1
status: submitted
generated_at: "2026-12-09T17:38:19.889Z"
scope: [frontend, backend, generic]
questions_file: clarification-questions.json
---

# Rearchitecture Clarification Answers

## 🖥️ Frontend

- **F1** Which frontend architecture should the Spring Boot website use? If choosing a client-side framework, specify its major version.
  - answer: Spring MVC + Thymeleaf (server-rendered)
  - source: user
- **F2** Which component library or styling approach should the dashboards use?
  - answer: Bootstrap 5
  - source: user
- **F3** Provide paths to screenshots or screen recordings of the existing Swing screens, or a reference URL. If none are available, say so and the design will be derived from the source code.
  - answer: no screenshorts available; derive design from source code
  - source: user
- **F4** Should the web UI retain the existing navy, white, and light-blue theme, or follow another design system? Provide a link or token path if applicable.
  - answer: Retain the existing navy, white, and light-blue theme; adapt it for responsive web screens.
  - source: user
- **F5** Which accessibility standard should the website target?
  - answer: WCAG 2.1 AA
  - source: user
- **F6** Which browsers should the website support?
  - answer: modern evergreen (Chrome, Firefox, Safari, Edge — latest 2 major versions)
  - source: user
- **F7** What responsive layout strategy should be used for the admin and student dashboards?
  - answer: Mobile-first, adapting the current layout
  - source: user
- **F8** Which locales should be supported?
  - answer: English only
  - source: user
- **F9** If a client-side frontend is selected, do you have a state-management preference? For server-rendered pages, the default is to keep state server-side where possible.
  - answer: No additional client-side state library
  - source: user
- **F10** Do you have a routing preference? Spring MVC + Thymeleaf can use Spring MVC routes; a client-side app can use its framework's standard router.
  - answer: Spring MVC routes for server-rendered pages
  - source: user

## ⚙️ Backend

- **B1** Which Spring Boot major version should the backend use?
  - answer: Spring Boot 3.5.x
  - source: user
- **B2** The existing desktop application has no external API identified. Should the new web/API routes be freely designed, versioned for future clients, or held to another compatibility policy?
  - answer: can break
  - source: user
- **B3** How should existing data in data/online_exam.db be handled when PostgreSQL is introduced?
  - answer: Migrate existing SQLite data to PostgreSQL
  - source: user
- **B4** What authentication approach should protect admin and student features? The current application uses role-based access and salted PBKDF2 password hashes.
  - answer: Spring Security with existing password hashes and roles
  - source: user
- **B5** Are there latency, throughput, availability, or other service-level targets?
  - answer: No specific SLA; suitable for a college demonstration
  - source: user

## 📋 General

- **G1** Confirm or refine what successful delivery means.
  - answer: The project is complete when a fully functional, responsive Online Examination System website is deployed online.

Both admin and student roles must work.

Admin must be able to create examinations, manage MCQ questions, manage students and view results.

Students must be able to register, log in, attend timed examinations and view automatically calculated results.

PostgreSQL must store application data permanently.

Authentication, role-based access, server-side validation and examination security must work correctly.

All core workflows must be tested successfully.

The website must have a professional navy, white and light-blue UI and be accessible through a public URL.
  - source: user
- **G2** What should explicitly remain out of scope for this rewrite?
  - answer: Keep the project focused on the college micro project.

Exclude payment gateways, video proctoring, AI-based cheating detection, mobile applications, external identity providers, email/SMS integrations and complex analytics.

Prioritize core examination functionality, professional UI/UX, security and reliable deployment.
  - source: user
- **G3** How should existing tests be treated during the rewrite?
  - answer: partial: preserve core behavior tests; replace UI tests
  - source: user
- **G4** Where should the rewritten website be created? A sibling folder keeps the original application intact while the rewrite is built.
  - answer: online-exam-java-new
  - source: user
- **G5** List any other requirements, exclusions, dependencies, compliance rules, or operational constraints.
  - answer: Keep the original Java Swing project unchanged.

Use Java 17 and Maven. Build the new web application in the sibling folder online-exam-java-new.

Preserve existing business logic and password compatibility wherever possible.

Do not lose existing SQLite data during migration.

Use PostgreSQL for production, environment variables for secrets, and secure role-based access.

Prioritize working features over unnecessary animations. Ensure the application can be deployed on Render.
  - source: user
