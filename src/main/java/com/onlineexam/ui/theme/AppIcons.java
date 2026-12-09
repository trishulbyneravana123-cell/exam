package com.onlineexam.ui.theme;

import javax.swing.Icon;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Component;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.Arc2D;
import java.awt.geom.Ellipse2D;
import java.awt.geom.GeneralPath;
import java.awt.geom.Line2D;
import java.awt.geom.RoundRectangle2D;

/**
 * Crisp Java2D vector icon library styled for the Navy/White/Light-Blue design system.
 */
public final class AppIcons {

    public enum Kind {
        BRAND_SHIELD,
        DASHBOARD,
        EXAMS,
        QUESTIONS,
        STUDENTS,
        RESULTS,
        PROFILE,
        LOGOUT,
        PLUS,
        EDIT,
        TRASH,
        SEARCH,
        CLOCK,
        CHECK_CIRCLE,
        ALERT_TRIANGLE,
        ERROR_CIRCLE,
        INFO_CIRCLE,
        EXPORT,
        REFRESH,
        LOCK,
        PLAY,
        TOGGLE,
        EYE,
        USER
    }

    private AppIcons() {
    }

    public static Icon of(Kind kind, int size, Color color) {
        return new VectorIcon(kind, size, color);
    }

    private static final class VectorIcon implements Icon {
        private final Kind kind;
        private final int size;
        private final Color color;

        VectorIcon(Kind kind, int size, Color color) {
            this.kind = kind;
            this.size = size;
            this.color = color;
        }

        @Override
        public int getIconWidth() {
            return size;
        }

        @Override
        public int getIconHeight() {
            return size;
        }

        @Override
        public void paintIcon(Component c, Graphics g, int x, int y) {
            Graphics2D g2 = (Graphics2D) g.create();
            g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g2.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
            g2.translate(x, y);
            g2.setColor(color);
            float s = size;
            float strokeWidth = Math.max(1.4f, s / 10.5f);
            g2.setStroke(new BasicStroke(strokeWidth, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));

            switch (kind) {
                case BRAND_SHIELD -> paintShield(g2, s);
                case DASHBOARD -> paintDashboard(g2, s);
                case EXAMS -> paintExams(g2, s);
                case QUESTIONS -> paintQuestions(g2, s);
                case STUDENTS, USER -> paintUser(g2, s);
                case RESULTS -> paintResults(g2, s);
                case PROFILE, LOCK -> paintLock(g2, s);
                case LOGOUT -> paintLogout(g2, s);
                case PLUS -> paintPlus(g2, s);
                case EDIT -> paintEdit(g2, s);
                case TRASH -> paintTrash(g2, s);
                case SEARCH -> paintSearch(g2, s);
                case CLOCK -> paintClock(g2, s);
                case CHECK_CIRCLE -> paintCheckCircle(g2, s);
                case ALERT_TRIANGLE -> paintAlertTriangle(g2, s);
                case ERROR_CIRCLE -> paintErrorCircle(g2, s);
                case INFO_CIRCLE -> paintInfoCircle(g2, s);
                case EXPORT -> paintExport(g2, s);
                case REFRESH -> paintRefresh(g2, s);
                case PLAY -> paintPlay(g2, s);
                case TOGGLE -> paintToggle(g2, s);
                case EYE -> paintEye(g2, s);
            }
            g2.dispose();
        }

        private void paintShield(Graphics2D g2, float s) {
            GeneralPath p = new GeneralPath();
            p.moveTo(s * 0.50f, s * 0.10f);
            p.lineTo(s * 0.85f, s * 0.24f);
            p.lineTo(s * 0.85f, s * 0.52f);
            p.curveTo(s * 0.85f, s * 0.74f, s * 0.68f, s * 0.86f, s * 0.50f, s * 0.92f);
            p.curveTo(s * 0.32f, s * 0.86f, s * 0.15f, s * 0.74f, s * 0.15f, s * 0.52f);
            p.lineTo(s * 0.15f, s * 0.24f);
            p.closePath();
            g2.draw(p);
            g2.draw(new Line2D.Float(s * 0.35f, s * 0.52f, s * 0.46f, s * 0.63f));
            g2.draw(new Line2D.Float(s * 0.46f, s * 0.63f, s * 0.67f, s * 0.40f));
        }

        private void paintDashboard(Graphics2D g2, float s) {
            float g = s * 0.14f;
            float w = s * 0.31f;
            g2.draw(new RoundRectangle2D.Float(g, g, w, w, 3, 3));
            g2.draw(new RoundRectangle2D.Float(s - g - w, g, w, w, 3, 3));
            g2.draw(new RoundRectangle2D.Float(g, s - g - w, w, w, 3, 3));
            g2.draw(new RoundRectangle2D.Float(s - g - w, s - g - w, w, w, 3, 3));
        }

        private void paintExams(Graphics2D g2, float s) {
            g2.draw(new RoundRectangle2D.Float(s * 0.20f, s * 0.12f, s * 0.60f, s * 0.76f, 4, 4));
            g2.draw(new Line2D.Float(s * 0.33f, s * 0.34f, s * 0.67f, s * 0.34f));
            g2.draw(new Line2D.Float(s * 0.33f, s * 0.51f, s * 0.67f, s * 0.51f));
            g2.draw(new Line2D.Float(s * 0.33f, s * 0.68f, s * 0.55f, s * 0.68f));
        }

        private void paintQuestions(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.13f, s * 0.13f, s * 0.74f, s * 0.74f));
            g2.draw(new Arc2D.Float(s * 0.37f, s * 0.27f, s * 0.26f, s * 0.24f, 180, -240, Arc2D.OPEN));
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.52f, s * 0.50f, s * 0.59f));
            g2.fill(new Ellipse2D.Float(s * 0.45f, s * 0.68f, s * 0.10f, s * 0.10f));
        }

        private void paintUser(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.33f, s * 0.15f, s * 0.34f, s * 0.34f));
            g2.draw(new Arc2D.Float(s * 0.18f, s * 0.56f, s * 0.64f, s * 0.50f, 0, 180, Arc2D.OPEN));
        }

        private void paintResults(Graphics2D g2, float s) {
            g2.draw(new Line2D.Float(s * 0.14f, s * 0.84f, s * 0.86f, s * 0.84f));
            g2.draw(new RoundRectangle2D.Float(s * 0.20f, s * 0.50f, s * 0.14f, s * 0.34f, 2, 2));
            g2.draw(new RoundRectangle2D.Float(s * 0.43f, s * 0.26f, s * 0.14f, s * 0.58f, 2, 2));
            g2.draw(new RoundRectangle2D.Float(s * 0.66f, s * 0.38f, s * 0.14f, s * 0.46f, 2, 2));
        }

        private void paintLock(Graphics2D g2, float s) {
            g2.draw(new RoundRectangle2D.Float(s * 0.20f, s * 0.45f, s * 0.60f, s * 0.42f, 4, 4));
            g2.draw(new Arc2D.Float(s * 0.32f, s * 0.16f, s * 0.36f, s * 0.44f, 0, 180, Arc2D.OPEN));
            g2.fill(new Ellipse2D.Float(s * 0.45f, s * 0.61f, s * 0.10f, s * 0.10f));
        }

        private void paintLogout(Graphics2D g2, float s) {
            g2.draw(new Arc2D.Float(s * 0.14f, s * 0.16f, s * 0.50f, s * 0.68f, 55, 250, Arc2D.OPEN));
            g2.draw(new Line2D.Float(s * 0.44f, s * 0.50f, s * 0.86f, s * 0.50f));
            g2.draw(new Line2D.Float(s * 0.70f, s * 0.33f, s * 0.86f, s * 0.50f));
            g2.draw(new Line2D.Float(s * 0.70f, s * 0.67f, s * 0.86f, s * 0.50f));
        }

        private void paintPlus(Graphics2D g2, float s) {
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.20f, s * 0.50f, s * 0.80f));
            g2.draw(new Line2D.Float(s * 0.20f, s * 0.50f, s * 0.80f, s * 0.50f));
        }

        private void paintEdit(Graphics2D g2, float s) {
            GeneralPath p = new GeneralPath();
            p.moveTo(s * 0.18f, s * 0.82f);
            p.lineTo(s * 0.22f, s * 0.62f);
            p.lineTo(s * 0.68f, s * 0.16f);
            p.lineTo(s * 0.84f, s * 0.32f);
            p.lineTo(s * 0.38f, s * 0.78f);
            p.closePath();
            g2.draw(p);
        }

        private void paintTrash(Graphics2D g2, float s) {
            g2.draw(new Line2D.Float(s * 0.18f, s * 0.28f, s * 0.82f, s * 0.28f));
            g2.draw(new Line2D.Float(s * 0.38f, s * 0.16f, s * 0.62f, s * 0.16f));
            g2.draw(new RoundRectangle2D.Float(s * 0.26f, s * 0.28f, s * 0.48f, s * 0.56f, 3, 3));
            g2.draw(new Line2D.Float(s * 0.42f, s * 0.42f, s * 0.42f, s * 0.70f));
            g2.draw(new Line2D.Float(s * 0.58f, s * 0.42f, s * 0.58f, s * 0.70f));
        }

        private void paintSearch(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.15f, s * 0.15f, s * 0.52f, s * 0.52f));
            g2.draw(new Line2D.Float(s * 0.60f, s * 0.60f, s * 0.85f, s * 0.85f));
        }

        private void paintClock(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.13f, s * 0.13f, s * 0.74f, s * 0.74f));
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.27f, s * 0.50f, s * 0.52f));
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.52f, s * 0.68f, s * 0.60f));
        }

        private void paintCheckCircle(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.13f, s * 0.13f, s * 0.74f, s * 0.74f));
            g2.draw(new Line2D.Float(s * 0.33f, s * 0.51f, s * 0.45f, s * 0.63f));
            g2.draw(new Line2D.Float(s * 0.45f, s * 0.63f, s * 0.69f, s * 0.37f));
        }

        private void paintAlertTriangle(Graphics2D g2, float s) {
            GeneralPath p = new GeneralPath();
            p.moveTo(s * 0.50f, s * 0.14f);
            p.lineTo(s * 0.88f, s * 0.84f);
            p.lineTo(s * 0.12f, s * 0.84f);
            p.closePath();
            g2.draw(p);
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.39f, s * 0.50f, s * 0.58f));
            g2.fill(new Ellipse2D.Float(s * 0.45f, s * 0.67f, s * 0.10f, s * 0.10f));
        }

        private void paintErrorCircle(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.13f, s * 0.13f, s * 0.74f, s * 0.74f));
            g2.draw(new Line2D.Float(s * 0.36f, s * 0.36f, s * 0.64f, s * 0.64f));
            g2.draw(new Line2D.Float(s * 0.64f, s * 0.36f, s * 0.36f, s * 0.64f));
        }

        private void paintInfoCircle(Graphics2D g2, float s) {
            g2.draw(new Ellipse2D.Float(s * 0.13f, s * 0.13f, s * 0.74f, s * 0.74f));
            g2.fill(new Ellipse2D.Float(s * 0.45f, s * 0.28f, s * 0.10f, s * 0.10f));
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.45f, s * 0.50f, s * 0.70f));
        }

        private void paintExport(Graphics2D g2, float s) {
            g2.draw(new Line2D.Float(s * 0.50f, s * 0.18f, s * 0.50f, s * 0.65f));
            g2.draw(new Line2D.Float(s * 0.33f, s * 0.35f, s * 0.50f, s * 0.18f));
            g2.draw(new Line2D.Float(s * 0.67f, s * 0.35f, s * 0.50f, s * 0.18f));
            g2.draw(new Arc2D.Float(s * 0.18f, s * 0.52f, s * 0.64f, s * 0.32f, 180, 180, Arc2D.OPEN));
        }

        private void paintRefresh(Graphics2D g2, float s) {
            g2.draw(new Arc2D.Float(s * 0.16f, s * 0.16f, s * 0.68f, s * 0.68f, 35, 290, Arc2D.OPEN));
            g2.draw(new Line2D.Float(s * 0.70f, s * 0.18f, s * 0.84f, s * 0.30f));
            g2.draw(new Line2D.Float(s * 0.84f, s * 0.30f, s * 0.66f, s * 0.36f));
        }

        private void paintPlay(Graphics2D g2, float s) {
            GeneralPath p = new GeneralPath();
            p.moveTo(s * 0.28f, s * 0.20f);
            p.lineTo(s * 0.80f, s * 0.50f);
            p.lineTo(s * 0.28f, s * 0.80f);
            p.closePath();
            g2.fill(p);
        }

        private void paintToggle(Graphics2D g2, float s) {
            g2.draw(new RoundRectangle2D.Float(s * 0.12f, s * 0.28f, s * 0.76f, s * 0.44f, s * 0.44f, s * 0.44f));
            g2.fill(new Ellipse2D.Float(s * 0.54f, s * 0.35f, s * 0.30f, s * 0.30f));
        }

        private void paintEye(Graphics2D g2, float s) {
            g2.draw(new Arc2D.Float(s * 0.12f, s * 0.25f, s * 0.76f, s * 0.50f, 0, 180, Arc2D.OPEN));
            g2.draw(new Arc2D.Float(s * 0.12f, s * 0.25f, s * 0.76f, s * 0.50f, 180, 180, Arc2D.OPEN));
            g2.fill(new Ellipse2D.Float(s * 0.42f, s * 0.42f, s * 0.16f, s * 0.16f));
        }
    }
}
