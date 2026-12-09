package com.onlineexam.ui.theme;

import com.formdev.flatlaf.FlatLightLaf;

import javax.swing.UIManager;
import java.awt.Color;
import java.awt.Font;
import java.awt.GraphicsEnvironment;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Centralized Navy Blue, White, and Subtle Light Blue design tokens and FlatLaf configuration.
 */
public final class AppTheme {

    // Core Palette: Navy Blue, White & Subtle Light Blue
    public static final Color NAVY_DEEP = new Color(9, 23, 49);          // #091731
    public static final Color NAVY_DARK = new Color(15, 35, 71);         // #0F2347
    public static final Color NAVY_PRIMARY = new Color(22, 53, 103);     // #163567
    public static final Color NAVY_HOVER = new Color(31, 71, 136);       // #1F4788
    public static final Color BLUE_ACCENT = new Color(37, 99, 235);      // #2563EB
    public static final Color BLUE_SKY = new Color(96, 165, 250);        // #60A5FA
    public static final Color LIGHT_BLUE_BG = new Color(239, 246, 255);  // #EFF6FF
    public static final Color LIGHT_BLUE_TINT = new Color(248, 250, 255);// #F8FAFF
    public static final Color LIGHT_BLUE_BORDER = new Color(191, 219, 254); // #BFDBFE

    public static final Color BG_CANVAS = new Color(243, 246, 251);      // #F3F6FB
    public static final Color CARD_BG = Color.WHITE;
    public static final Color TABLE_HEADER_BG = new Color(241, 245, 252);
    public static final Color TABLE_HOVER_BG = new Color(245, 249, 255);
    public static final Color BORDER_SUBTLE = new Color(226, 232, 240);  // #E2E8F0
    public static final Color BORDER_STRONG = new Color(203, 213, 225);  // #CBD5E1

    public static final Color TEXT_PRIMARY = new Color(15, 23, 42);      // #0F172A
    public static final Color TEXT_SECONDARY = new Color(71, 85, 105);   // #475569
    public static final Color TEXT_MUTED = new Color(100, 116, 139);     // #64748B
    public static final Color TEXT_ON_NAVY = new Color(241, 245, 249);   // #F1F5F9
    public static final Color TEXT_ON_NAVY_MUTED = new Color(165, 186, 218);

    // Semantic Status Colors
    public static final Color SUCCESS_BG = new Color(220, 252, 231);
    public static final Color SUCCESS_BORDER = new Color(134, 239, 172);
    public static final Color SUCCESS_TEXT = new Color(22, 101, 52);

    public static final Color DANGER_BG = new Color(254, 226, 226);
    public static final Color DANGER_BORDER = new Color(252, 165, 165);
    public static final Color DANGER_TEXT = new Color(153, 27, 27);

    public static final Color WARNING_BG = new Color(254, 243, 199);
    public static final Color WARNING_BORDER = new Color(253, 224, 71);
    public static final Color WARNING_TEXT = new Color(146, 64, 14);

    // Typography
    private static final String FONT_FAMILY = resolveFontFamily();
    public static final Font FONT_HERO = new Font(FONT_FAMILY, Font.BOLD, 27);
    public static final Font FONT_H1 = new Font(FONT_FAMILY, Font.BOLD, 22);
    public static final Font FONT_H2 = new Font(FONT_FAMILY, Font.BOLD, 17);
    public static final Font FONT_H3 = new Font(FONT_FAMILY, Font.BOLD, 14);
    public static final Font FONT_BODY = new Font(FONT_FAMILY, Font.PLAIN, 13);
    public static final Font FONT_BODY_BOLD = new Font(FONT_FAMILY, Font.BOLD, 13);
    public static final Font FONT_SMALL = new Font(FONT_FAMILY, Font.PLAIN, 12);
    public static final Font FONT_SMALL_BOLD = new Font(FONT_FAMILY, Font.BOLD, 12);
    public static final Font FONT_KPI = new Font(FONT_FAMILY, Font.BOLD, 28);
    public static final Font FONT_MONO = new Font(Font.MONOSPACED, Font.BOLD, 17);

    private AppTheme() {
    }

    private static String resolveFontFamily() {
        try {
            String[] available = GraphicsEnvironment.getLocalGraphicsEnvironment().getAvailableFontFamilyNames();
            Set<String> set = new HashSet<>(Arrays.asList(available));
            for (String preferred : new String[]{"Segoe UI", "Inter", "Roboto", "Arial"}) {
                if (set.contains(preferred)) {
                    return preferred;
                }
            }
        } catch (Exception ignored) {
            // Headless environments or font lookup fallback
        }
        return Font.SANS_SERIF;
    }

    public static void setupLookAndFeel() {
        FlatLightLaf.setup();
        UIManager.put("defaultFont", FONT_BODY);
        UIManager.put("Button.arc", 10);
        UIManager.put("Component.arc", 10);
        UIManager.put("TextComponent.arc", 10);
        UIManager.put("CheckBox.arc", 6);
        UIManager.put("ProgressBar.arc", 999);
        UIManager.put("Component.focusWidth", 1);
        UIManager.put("Component.focusColor", BLUE_ACCENT);
        UIManager.put("Component.borderColor", BORDER_SUBTLE);
        UIManager.put("ScrollBar.width", 10);
        UIManager.put("ScrollBar.thumbArc", 999);
        UIManager.put("ScrollBar.trackArc", 999);
        UIManager.put("ScrollBar.thumb", new Color(195, 208, 226));
        UIManager.put("ScrollBar.hoverThumbColor", new Color(148, 168, 198));
        UIManager.put("Table.selectionBackground", LIGHT_BLUE_BG);
        UIManager.put("Table.selectionForeground", TEXT_PRIMARY);
        UIManager.put("Table.gridColor", BORDER_SUBTLE);
        UIManager.put("OptionPane.background", Color.WHITE);
        UIManager.put("Panel.background", Color.WHITE);
        UIManager.put("OptionPane.messageFont", FONT_BODY);
        UIManager.put("OptionPane.buttonFont", FONT_BODY_BOLD);
    }
}
