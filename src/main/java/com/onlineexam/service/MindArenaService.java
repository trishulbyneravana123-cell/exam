package com.onlineexam.service;

import com.onlineexam.dao.MindArenaDao;
import com.onlineexam.model.ArenaScore;
import com.onlineexam.model.Role;
import com.onlineexam.model.User;

import java.security.SecureRandom;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * Core Java backend business logic for Mind Arena: Sudoku generator/validator,
 * anti-guess scoring, session tracking, streaks, and analytics.
 */
public class MindArenaService {
    private static final Set<String> VALID_GAMES = Set.of(
            "sudoku", "sequence", "memory", "oddoneout", "pattern",
            "scramble", "riddles", "math", "2048", "reaction"
    );
    private static final Set<String> VALID_DIFFICULTIES = Set.of("EASY", "MEDIUM", "HARD");
    private static final SecureRandom SEED_RNG = new SecureRandom();

    private final MindArenaDao arenaDao;

    public MindArenaService() {
        this(new MindArenaDao());
    }

    public MindArenaService(MindArenaDao arenaDao) {
        this.arenaDao = arenaDao;
    }

    public record SudokuPuzzle(int gridSize, int boxRows, int boxCols, int[][] puzzle, int[][] solution, int blankCount) {}

    public SudokuPuzzle generateSudoku(int gridSize, String difficulty, long seed) {
        int size = (gridSize == 6) ? 6 : 4;
        String diff = VALID_DIFFICULTIES.contains(difficulty) ? difficulty : "EASY";
        int boxRows = 2;
        int boxCols = (size == 6) ? 3 : 2;
        Random rng = new Random(seed ^ (size * 31L) ^ diff.hashCode());

        int[][] grid = new int[size][size];
        fillSudoku(grid, 0, size, boxRows, boxCols, rng);

        int[][] solution = new int[size][size];
        for (int r = 0; r < size; r++) System.arraycopy(grid[r], 0, solution[r], 0, size);

        int removeTarget = switch (size) {
            case 6 -> switch (diff) { case "HARD" -> 23; case "MEDIUM" -> 19; default -> 14; };
            default -> switch (diff) { case "HARD" -> 10; case "MEDIUM" -> 8; default -> 6; };
        };

        List<int[]> coords = new ArrayList<>();
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) coords.add(new int[]{r, c});
        }
        Collections.shuffle(coords, rng);

        int removed = 0;
        for (int[] rc : coords) {
            if (removed >= removeTarget) break;
            int backup = grid[rc[0]][rc[1]];
            grid[rc[0]][rc[1]] = 0;
            if (countSolutions(grid, size, boxRows, boxCols, 2) == 1) {
                removed++;
            } else {
                grid[rc[0]][rc[1]] = backup;
            }
        }
        return new SudokuPuzzle(size, boxRows, boxCols, grid, solution, removed);
    }

    private boolean fillSudoku(int[][] grid, int pos, int size, int boxRows, int boxCols, Random rng) {
        if (pos == size * size) return true;
        int r = pos / size;
        int c = pos % size;
        List<Integer> nums = new ArrayList<>();
        for (int i = 1; i <= size; i++) nums.add(i);
        Collections.shuffle(nums, rng);
        for (int num : nums) {
            if (isSafeSudoku(grid, r, c, num, size, boxRows, boxCols)) {
                grid[r][c] = num;
                if (fillSudoku(grid, pos + 1, size, boxRows, boxCols, rng)) return true;
                grid[r][c] = 0;
            }
        }
        return false;
    }

    private boolean isSafeSudoku(int[][] grid, int r, int c, int num, int size, int boxRows, int boxCols) {
        for (int i = 0; i < size; i++) {
            if (grid[r][i] == num || grid[i][c] == num) return false;
        }
        int br = (r / boxRows) * boxRows;
        int bc = (c / boxCols) * boxCols;
        for (int dr = 0; dr < boxRows; dr++) {
            for (int dc = 0; dc < boxCols; dc++) {
                if (grid[br + dr][bc + dc] == num) return false;
            }
        }
        return true;
    }

    private int countSolutions(int[][] board, int size, int boxRows, int boxCols, int limit) {
        int emptyPos = -1;
        for (int i = 0; i < size * size; i++) {
            if (board[i / size][i % size] == 0) {
                emptyPos = i;
                break;
            }
        }
        if (emptyPos == -1) return 1;
        int r = emptyPos / size;
        int c = emptyPos % size;
        int total = 0;
        for (int num = 1; num <= size; num++) {
            if (isSafeSudoku(board, r, c, num, size, boxRows, boxCols)) {
                board[r][c] = num;
                total += countSolutions(board, size, boxRows, boxCols, limit - total);
                board[r][c] = 0;
                if (total >= limit) return total;
            }
        }
        return total;
    }

    public boolean validateCompletedSudoku(int[][] submitted, int[][] originalClues) {
        int size = originalClues != null ? originalClues.length : 0;
        if ((size != 4 && size != 6) || submitted == null || submitted.length != size) return false;
        int boxRows = 2;
        int boxCols = size == 6 ? 3 : 2;
        for (int r = 0; r < size; r++) {
            if (submitted[r] == null || submitted[r].length != size) return false;
            Set<Integer> rowSet = new HashSet<>();
            Set<Integer> colSet = new HashSet<>();
            for (int c = 0; c < size; c++) {
                if (originalClues[r][c] > 0 && submitted[r][c] != originalClues[r][c]) return false;
                int v = submitted[r][c];
                if (v < 1 || v > size) return false;
                rowSet.add(v);
                colSet.add(submitted[c][r]);
            }
            if (rowSet.size() != size || colSet.size() != size) return false;
        }
        for (int br = 0; br < size; br += boxRows) {
            for (int bc = 0; bc < size; bc += boxCols) {
                Set<Integer> boxSet = new HashSet<>();
                for (int dr = 0; dr < boxRows; dr++) {
                    for (int dc = 0; dc < boxCols; dc++) {
                        boxSet.add(submitted[br + dr][bc + dc]);
                    }
                }
                if (boxSet.size() != size) return false;
            }
        }
        return true;
    }

    public int calculateValidatedScore(int correctCount, int totalItems, int mistakes, int elapsedSeconds,
                                       String difficulty, boolean completed) {
        int safeTotal = Math.max(1, totalItems);
        int boundedCorrect = Math.max(0, Math.min(safeTotal, correctCount));
        int boundedMistakes = Math.max(0, Math.min(200, mistakes));
        int boundedSeconds = Math.max(1, Math.min(3600, elapsedSeconds));
        double mult = switch (difficulty) {
            case "HARD" -> 1.75;
            case "MEDIUM" -> 1.35;
            default -> 1.0;
        };
        double accuracy = (double) boundedCorrect / safeTotal;
        if (safeTotal > 1 && accuracy < 0.25 && !completed) {
            return 0;
        }
        long basePoints = Math.round(accuracy * 600.0 * mult);
        long window = Math.max(30, safeTotal * 20L);
        long timeBonus = (completed && accuracy >= 0.5)
                ? Math.round(Math.max(0.0, 1.0 - ((double) boundedSeconds / window)) * 220.0 * mult)
                : 0;
        long penalty = Math.min(basePoints, boundedMistakes * 35L);
        return (int) Math.max(0, basePoints + timeBonus - penalty);
    }

    public ArenaScore recordValidatedAttempt(User student, String gameId, String difficulty, boolean isDaily,
                                           boolean completed, int correctCount, int totalItems, int mistakes,
                                           int timeTakenSeconds) throws SQLException {
        if (student == null || student.getRole() != Role.STUDENT) {
            throw new SecurityException("Only active students can submit Mind Arena attempts.");
        }
        String cleanGame = gameId == null ? "" : gameId.trim().toLowerCase();
        String cleanDiff = difficulty == null ? "EASY" : difficulty.trim().toUpperCase();
        if (!VALID_GAMES.contains(cleanGame)) {
            throw new IllegalArgumentException("Unsupported Mind Arena game: " + gameId);
        }
        if (!VALID_DIFFICULTIES.contains(cleanDiff)) {
            throw new IllegalArgumentException("Unsupported difficulty: " + difficulty);
        }

        int boundedTime = Math.max(1, Math.min(3600, timeTakenSeconds));
        int computedScore = calculateValidatedScore(correctCount, totalItems, mistakes, boundedTime, cleanDiff, completed);
        int xpEarned = completed
                ? Math.max(20, (computedScore / 8) + (int) Math.round(25 * (cleanDiff.equals("HARD") ? 1.75 : cleanDiff.equals("MEDIUM") ? 1.35 : 1.0)))
                : Math.max(5, computedScore / 12);

        String nowIso = LocalDateTime.now().toString();
        String today = LocalDate.now().toString();
        String seed = Long.toHexString(SEED_RNG.nextLong());
        int sessionId = arenaDao.createSession(student.getId(), cleanGame, cleanDiff, isDaily,
                isDaily ? today : null, seed, nowIso, LocalDateTime.now().plusMinutes(30).toString());
        if (!arenaDao.markSessionSubmitted(sessionId, student.getId(), nowIso)) {
            throw new IllegalStateException("Duplicate submission rejected.");
        }

        ArenaScore record = new ArenaScore();
        record.setSessionId(sessionId);
        record.setStudentId(student.getId());
        record.setStudentName(student.getFullName());
        record.setStudentUsn(student.getUsn());
        record.setGameId(cleanGame);
        record.setDifficulty(cleanDiff);
        record.setDailyChallenge(isDaily);
        record.setCompleted(completed);
        record.setCorrectCount(Math.max(0, Math.min(totalItems, correctCount)));
        record.setTotalItems(Math.max(1, totalItems));
        record.setMistakes(Math.max(0, mistakes));
        record.setTimeTakenSeconds(boundedTime);
        record.setScore(computedScore);
        record.setXpEarned(xpEarned);
        record.setPlayedAt(nowIso.substring(0, Math.min(19, nowIso.length())));

        arenaDao.saveScore(record, isDaily ? today : null, "{}");
        arenaDao.upsertProfile(student.getId(), xpEarned, today, "[]", nowIso);
        return record;
    }

    public Map<String, Integer> getStudentSummary(int studentId) throws SQLException {
        return arenaDao.getStudentSummary(studentId);
    }

    public List<ArenaScore> getRecentHistory(int studentId) throws SQLException {
        return arenaDao.getRecentHistory(studentId, 15);
    }

    public List<Map<String, Object>> getLeaderboard() throws SQLException {
        return arenaDao.getLeaderboard(15);
    }

    public Map<String, Object> getAdminSummary() throws SQLException {
        return arenaDao.getAdminSummary();
    }
}
