const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oes-test-'));
process.env.DB_PATH = path.join(tempDir, 'test_exam.db');
delete process.env.DATABASE_URL;

const { handleApi } = require('../lib/router');
const { getDb } = require('../lib/db');

let server;
let baseUrl;

async function reqJson(pathname, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const setCookie = res.headers.get('set-cookie');
  const text = await res.text();
  let json = null;
  if ((res.headers.get('content-type') || '').includes('application/json')) {
    json = JSON.parse(text);
  }
  return { status: res.status, headers: res.headers, setCookie, text, json };
}

function extractSessionCookie(setCookieHeader) {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  const match = setCookieHeader.match(/oes_session=[^;]+/);
  assert.ok(match, 'Expected oes_session cookie');
  return match[0];
}

test.before(async () => {
  await getDb();
  server = http.createServer((req, res) => handleApi(req, res));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  try {
    const db = await getDb();
    if (db._raw && typeof db._raw.close === 'function') {
      db._raw.close();
    }
  } catch { /* ignore */ }
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch { /* ignore Windows handle delay in temp dir */ }
});

test('security headers, health endpoint, and cross-origin guard', async () => {
  const health = await reqJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'DENY');

  const crossOrigin = await reqJson('/api/auth/logout', {
    method: 'POST',
    headers: { Origin: 'https://evil.example.com' }
  });
  assert.equal(crossOrigin.status, 403);
});

test('USN student registration, login, and token revocation on logout & password change', async () => {
  const reg = await reqJson('/api/auth/register', {
    method: 'POST',
    body: {
      fullName: '=HYPERLINK("http://evil") Student',
      usn: '1MS22CS099',
      email: 'student99@university.edu',
      password: 'Password123!',
      confirmPassword: 'Password123!'
    }
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.json.user.usn, '1MS22CS099');
  assert.equal(reg.json.user.role, 'STUDENT');

  const login = await reqJson('/api/auth/login', {
    method: 'POST',
    body: {
      identifier: '1ms22cs099',
      password: 'Password123!',
      expectedRole: 'STUDENT',
      withOverview: true
    }
  });
  assert.equal(login.status, 200);
  assert.ok(login.json.overview);
  const oldCookie = extractSessionCookie(login.setCookie);

  const meBefore = await reqJson('/api/auth/me', { cookie: oldCookie });
  assert.equal(meBefore.json.user.usn, '1MS22CS099');

  // Password change must rotate token_version and invalidate previous cookie while returning fresh valid cookie
  const chg = await reqJson('/api/profile/password', {
    method: 'PUT',
    cookie: oldCookie,
    body: {
      currentPassword: 'Password123!',
      newPassword: 'Password456!',
      confirmNewPassword: 'Password456!'
    }
  });
  assert.equal(chg.status, 200);
  const newCookie = extractSessionCookie(chg.setCookie);

  const meWithRevokedCookie = await reqJson('/api/auth/me', { cookie: oldCookie });
  assert.equal(meWithRevokedCookie.json.user, null);

  const meWithNewCookie = await reqJson('/api/auth/me', { cookie: newCookie });
  assert.equal(meWithNewCookie.json.user.usn, '1MS22CS099');

  // Logout must also revoke cookie server-side via token_version bump
  const logout = await reqJson('/api/auth/logout', { method: 'POST', cookie: newCookie });
  assert.equal(logout.status, 200);

  const meAfterLogout = await reqJson('/api/auth/me', { cookie: newCookie });
  assert.equal(meAfterLogout.json.user, null);
});

test('resumable exam attempt, single-attempt duplicate guard, and CSV formula escaping', async () => {
  // Sign in newly registered student
  const stuLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { identifier: '1MS22CS099', password: 'Password456!', expectedRole: 'STUDENT' }
  });
  assert.equal(stuLogin.status, 200);
  const stuCookie = extractSessionCookie(stuLogin.setCookie);

  const avail = await reqJson('/api/exams/available', { cookie: stuCookie });
  const singleAttemptExam = avail.json.exams.find((e) => !e.allowMultipleAttempts);
  assert.ok(singleAttemptExam, 'Expected seeded single-attempt exam');

  const start1 = await reqJson(`/api/exams/${singleAttemptExam.id}/start`, {
    method: 'POST',
    cookie: stuCookie
  });
  assert.equal(start1.status, 200);
  assert.equal(start1.json.attempt.resumed, false);
  const firstQId = start1.json.questions[0].id;

  const prog = await reqJson(`/api/exams/${singleAttemptExam.id}/progress`, {
    method: 'PUT',
    cookie: stuCookie,
    body: { answers: { [firstQId]: 'B' }, flagged: [firstQId] }
  });
  assert.equal(prog.status, 200);
  assert.equal(prog.json.ok, true);
  assert.equal(prog.json.expired, false);

  const start2 = await reqJson(`/api/exams/${singleAttemptExam.id}/start`, {
    method: 'POST',
    cookie: stuCookie
  });
  assert.equal(start2.status, 200);
  assert.equal(start2.json.attempt.resumed, true);
  assert.equal(start2.json.attempt.answers[String(firstQId)], 'B');
  assert.deepEqual(start2.json.attempt.flagged, [firstQId]);

  // Parallel duplicate submissions on a single-attempt exam: exactly 1 succeeds (201) and 1 is rejected (400)
  const [subA, subB] = await Promise.all([
    reqJson(`/api/exams/${singleAttemptExam.id}/submit`, {
      method: 'POST',
      cookie: stuCookie,
      body: { answers: { [firstQId]: 'B' }, timeTakenSeconds: 45 }
    }),
    reqJson(`/api/exams/${singleAttemptExam.id}/submit`, {
      method: 'POST',
      cookie: stuCookie,
      body: { answers: { [firstQId]: 'B' }, timeTakenSeconds: 45 }
    })
  ]);
  const statuses = [subA.status, subB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 400]);

  // Admin login, bulk import, and CSV formula injection check
  const adminLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: {
      identifier: 'trishulbyneravana123@gmail.com',
      password: process.env.ADMIN_PRESET_PASSWORD || 'J@va4all0fyou',
      expectedRole: 'ADMIN'
    }
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = extractSessionCookie(adminLogin.setCookie);

  const csvRes = await reqJson('/api/admin/results/csv', { cookie: adminCookie });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.text.includes('"\'=HYPERLINK(""http://evil"") Student"'));

  const createdExam = await reqJson('/api/admin/exams', {
    method: 'POST',
    cookie: adminCookie,
    body: {
      title: 'Automated Verification Exam',
      subject: 'QA Testing',
      durationMinutes: 15,
      passingMarks: 10
    }
  });
  assert.equal(createdExam.status, 201);

  const bulk = await reqJson(`/api/admin/exams/${createdExam.json.exam.id}/questions/bulk`, {
    method: 'POST',
    cookie: adminCookie,
    body: {
      questions: [
        {
          questionText: 'What does HTTP status code 201 indicate?',
          optionA: 'Accepted',
          optionB: 'Created',
          optionC: 'No Content',
          optionD: 'Conflict',
          correctOption: 'B',
          marks: 10,
          explanation: '201 Created confirms a new resource was created.'
        },
        {
          questionText: 'Which SQL constraint prevents duplicate values?',
          optionA: 'DEFAULT',
          optionB: 'CHECK',
          optionC: 'UNIQUE',
          optionD: 'NOT NULL',
          correctOption: 'C',
          marks: 10,
          explanation: 'UNIQUE enforces column uniqueness.'
        }
      ]
    }
  });
  assert.equal(bulk.status, 201);
  assert.equal(bulk.json.importedCount, 2);
  assert.equal(bulk.json.questions.length, 2);

  // Manage duration & total marks cleanly via PUT /api/admin/exams/:id/marks
  const marksUpdate = await reqJson(`/api/admin/exams/${createdExam.json.exam.id}/marks`, {
    method: 'PUT',
    cookie: adminCookie,
    body: { durationMinutes: 45, marksPerQuestion: 5, passingMarks: 6 }
  });
  assert.equal(marksUpdate.status, 200);
  assert.equal(marksUpdate.json.exam.durationMinutes, 45);
  assert.equal(marksUpdate.json.exam.totalMarks, 10);
  assert.equal(marksUpdate.json.exam.passingMarks, 6);

  // Upcoming scheduled exam enforcement
  const futureStart = new Date(Date.now() + 3600_000).toISOString();
  const futureEnd = new Date(Date.now() + 7200_000).toISOString();
  const schedExam = await reqJson(`/api/admin/exams/${createdExam.json.exam.id}`, {
    method: 'PUT',
    cookie: adminCookie,
    body: {
      title: 'Automated Verification Exam',
      subject: 'QA Testing',
      durationMinutes: 45,
      passingMarks: 6,
      startsAt: futureStart,
      endsAt: futureEnd,
      published: true,
      allowMultipleAttempts: true
    }
  });
  assert.equal(schedExam.status, 200);
  assert.equal(schedExam.json.exam.scheduleStatus, 'UPCOMING');

  const stuOv = await reqJson('/api/overview/student', { cookie: stuCookie });
  assert.equal(stuOv.status, 200);
  assert.ok(stuOv.json.upcomingExams.some((e) => e.id === createdExam.json.exam.id));
  assert.ok(typeof stuOv.json.stats.highestPercentage === 'number');
  assert.ok(typeof stuOv.json.stats.averageScore === 'number');
  assert.ok(stuOv.json.stats.distinctExamsAttempted >= 1);
  assert.ok(Array.isArray(stuOv.json.performanceHistory) && stuOv.json.performanceHistory.length >= 1);
  assert.ok(Array.isArray(stuOv.json.subjectBreakdown) && stuOv.json.subjectBreakdown.length >= 1);

  const adminOv = await reqJson('/api/admin/overview', { cookie: adminCookie });
  assert.equal(adminOv.status, 200);
  assert.ok(typeof adminOv.json.stats.averageMarks === 'number');
  assert.ok(typeof adminOv.json.stats.participationRate === 'number');
  assert.ok(adminOv.json.stats.participatingStudents >= 1);
  assert.ok(adminOv.json.stats.activeStudents >= 1);
  assert.ok(adminOv.json.scoreBands && typeof adminOv.json.scoreBands.band0_39 === 'number');
  assert.ok(Array.isArray(adminOv.json.studentPerformance) && adminOv.json.studentPerformance.length >= 1);
  assert.ok(Array.isArray(adminOv.json.examParticipation) && adminOv.json.examParticipation.length >= 1);

  const blockedStart = await reqJson(`/api/exams/${createdExam.json.exam.id}/start`, {
    method: 'POST',
    cookie: stuCookie
  });
  assert.equal(blockedStart.status, 400);

  const blockedSubmitUpcoming = await reqJson(`/api/exams/${createdExam.json.exam.id}/submit`, {
    method: 'POST',
    cookie: stuCookie,
    body: { answers: {} }
  });
  assert.equal(blockedSubmitUpcoming.status, 400);

  // Verify answer modification & saved-answer recovery when submit omits body.answers
  await reqJson(`/api/admin/exams/${createdExam.json.exam.id}`, {
    method: 'PUT',
    cookie: adminCookie,
    body: {
      title: 'Automated Verification Exam',
      subject: 'QA Testing',
      durationMinutes: 45,
      passingMarks: 6,
      startsAt: null,
      endsAt: null,
      published: true,
      allowMultipleAttempts: true
    }
  });
  const sOpen = await reqJson(`/api/exams/${createdExam.json.exam.id}/start`, { method: 'POST', cookie: stuCookie });
  assert.equal(sOpen.status, 200);
  const qA = sOpen.json.questions[0].id;
  const qB = sOpen.json.questions[1].id;
  await reqJson(`/api/exams/${createdExam.json.exam.id}/progress`, {
    method: 'PUT',
    cookie: stuCookie,
    body: { answers: { [qA]: 'A' }, flagged: [qA] }
  });
  // Modify answer from A to B
  await reqJson(`/api/exams/${createdExam.json.exam.id}/progress`, {
    method: 'PUT',
    cookie: stuCookie,
    body: { answers: { [qA]: 'B' }, flagged: [] }
  });
  const recoveredSub = await reqJson(`/api/exams/${createdExam.json.exam.id}/submit`, {
    method: 'POST',
    cookie: stuCookie,
    body: { timeTakenSeconds: 30 }
  });
  assert.equal(recoveredSub.status, 201);
  assert.equal(recoveredSub.json.result.correctCount, 1);

  // Participation & Report & Enriched Admin Users & Filtered CSV
  const part = await reqJson(`/api/admin/exams/${singleAttemptExam.id}/participation`, { cookie: adminCookie });
  assert.equal(part.status, 200);
  assert.ok(part.json.summary.participatedCount >= 1);
  assert.ok(Array.isArray(part.json.nonParticipants));

  const report = await reqJson(`/api/admin/exams/${singleAttemptExam.id}/report`, { cookie: adminCookie });
  assert.equal(report.status, 200);
  assert.ok(report.json.metrics.totalSubmissions >= 1);
  assert.ok(report.json.bands);

  const usersRes = await reqJson('/api/admin/users', { cookie: adminCookie });
  assert.equal(usersRes.status, 200);
  const stuRec = usersRes.json.users.find((u) => u.usn === '1MS22CS099');
  assert.ok(stuRec && stuRec.attemptCount >= 1);

  const filteredCsv = await reqJson(`/api/admin/results/csv?examId=${singleAttemptExam.id}`, { cookie: adminCookie });
  assert.equal(filteredCsv.status, 200);
  assert.ok(filteredCsv.text.includes(singleAttemptExam.title));

  // Role isolation & missing resource 404 checks
  const forbiddenAdmin = await reqJson('/api/admin/exams', { cookie: stuCookie });
  assert.equal(forbiddenAdmin.status, 403);
  const unauthAdmin = await reqJson('/api/admin/exams');
  assert.equal(unauthAdmin.status, 401);
  const missingExamQ = await reqJson('/api/admin/exams/999999/questions', { cookie: adminCookie });
  assert.equal(missingExamQ.status, 404);
  const missingUserPass = await reqJson('/api/admin/users/999999/password', {
    method: 'PUT',
    cookie: adminCookie,
    body: { newPassword: 'validPass1', confirmPassword: 'validPass1' }
  });
  assert.equal(missingUserPass.status, 404);

  // Auto-unpublish safety when lowering question marks causes passingMarks > totalMarks
  await reqJson(`/api/admin/questions/${qA}`, {
    method: 'PUT',
    cookie: adminCookie,
    body: {
      questionText: 'What does HTTP status code 201 indicate?',
      optionA: 'Accepted',
      optionB: 'Created',
      optionC: 'No Content',
      optionD: 'Conflict',
      correctOption: 'B',
      marks: 1,
      explanation: '201 Created confirms a new resource was created.'
    }
  });
  const lowerQ = await reqJson(`/api/admin/questions/${qB}`, {
    method: 'PUT',
    cookie: adminCookie,
    body: {
      questionText: 'Which SQL constraint prevents duplicate values?',
      optionA: 'DEFAULT',
      optionB: 'CHECK',
      optionC: 'UNIQUE',
      optionD: 'NOT NULL',
      correctOption: 'C',
      marks: 1,
      explanation: 'UNIQUE enforces column uniqueness.'
    }
  });
  assert.equal(lowerQ.status, 200);
  assert.equal(lowerQ.json.unpublishedDueToMarks, true);

  // Admin logout revokes session
  const adminLogout = await reqJson('/api/auth/logout', { method: 'POST', cookie: adminCookie });
  assert.equal(adminLogout.status, 200);
  const adminAfterLogout = await reqJson('/api/admin/overview', { cookie: adminCookie });
  assert.equal(adminAfterLogout.status, 401);
});

test('Mind Arena 10 games, Sudoku generator, anti-cheat scoring, leaderboard, and admin analytics', async () => {
  const arena = require('../lib/arena');

  // Verify 4x4 & 6x6 deterministic Sudoku generation & strict validation
  const sdk4 = arena.generateSudokuPuzzle('test-seed-4', 4, 'MEDIUM');
  assert.equal(sdk4.gridSize, 4);
  assert.equal(arena.isValidCompletedSudoku(sdk4.solution, sdk4.puzzle).valid, true);
  assert.equal(arena.isValidCompletedSudoku([[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]], sdk4.puzzle).valid, false);

  const sdk6 = arena.generateSudokuPuzzle('test-seed-6', 6, 'HARD');
  assert.equal(sdk6.gridSize, 6);
  assert.equal(arena.isValidCompletedSudoku(sdk6.solution, sdk6.puzzle).valid, true);

  // Student & Admin login
  const stuLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'alice', password: 'student123', expectedRole: 'STUDENT' }
  });
  assert.equal(stuLogin.status, 200);
  const stuCookie = extractSessionCookie(stuLogin.setCookie);

  const admLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: {
      identifier: 'trishulbyneravana123@gmail.com',
      password: process.env.ADMIN_PRESET_PASSWORD || 'J@va4all0fyou',
      expectedRole: 'ADMIN'
    }
  });
  assert.equal(admLogin.status, 200);
  const admCookie = extractSessionCookie(admLogin.setCookie);

  // Role isolation checks
  assert.equal((await reqJson('/api/arena/dashboard', { cookie: admCookie })).status, 403);
  assert.equal((await reqJson('/api/admin/arena/overview', { cookie: stuCookie })).status, 403);

  const dash1 = await reqJson('/api/arena/dashboard', { cookie: stuCookie });
  assert.equal(dash1.status, 200);
  assert.equal(dash1.json.games.length, 10);
  assert.ok(dash1.json.dailyChallenge && dash1.json.dailyChallenge.gameId);

  // Start & play every one of the 10 mini-games through live API
  const gamesToRun = ['sudoku', 'sequence', 'memory', 'oddoneout', 'pattern', 'scramble', 'riddles', 'math', '2048', 'reaction'];
  for (const gameId of gamesToRun) {
    const startRes = await reqJson('/api/arena/session/start', {
      method: 'POST',
      cookie: stuCookie,
      body: { gameId, difficulty: 'EASY', gridSize: gameId === 'sudoku' ? 4 : undefined }
    });
    assert.equal(startRes.status, 201, `Start failed for ${gameId}`);
    const sid = startRes.json.session.id;

    let subBody = { elapsedSeconds: 12 };
    if (gameId === 'sudoku') {
      // Solve using generated puzzle clues on test harness
      const clues = startRes.json.challenge.puzzle;
      const g = clues.map((r) => [...r]);
      const ok = (r, c, n) => {
        for (let k = 0; k < 4; k += 1) if (g[r][k] === n || g[k][c] === n) return false;
        const br = Math.floor(r / 2) * 2; const bc = Math.floor(c / 2) * 2;
        for (let dr = 0; dr < 2; dr += 1) for (let dc = 0; dc < 2; dc += 1) if (g[br + dr][bc + dc] === n) return false;
        return true;
      };
      const solve = (pos) => {
        if (pos === 16) return true;
        const r = Math.floor(pos / 4); const c = pos % 4;
        if (g[r][c] > 0) return solve(pos + 1);
        for (let n = 1; n <= 4; n += 1) { if (ok(r, c, n)) { g[r][c] = n; if (solve(pos + 1)) return true; g[r][c] = 0; } }
        return false;
      };
      solve(0);
      subBody = { board: g, mistakes: 0, hintsUsed: 0, elapsedSeconds: 18 };
    } else if (gameId === 'memory') {
      subBody = { matchedPairs: 6, moves: 7, elapsedSeconds: 20 };
    } else if (gameId === '2048') {
      subBody = {
        board: [[2, 4, 8, 16], [32, 64, 128, 256], [512, 4, 2, 0], [0, 0, 0, 0]],
        gameScore: 2400,
        movesCount: 60,
        elapsedSeconds: 45
      };
    } else if (gameId === 'reaction') {
      subBody = {
        rounds: startRes.json.challenge.trials.map(() => ({ clicked: true, reactionMs: 260 })),
        elapsedSeconds: 10
      };
    } else if (gameId === 'riddles') {
      const check0 = await reqJson(`/api/arena/session/${sid}/check-item`, {
        method: 'POST',
        cookie: stuCookie,
        body: { index: 0, answer: 'B' }
      });
      assert.equal(check0.status, 200);
      assert.ok(typeof check0.json.explanation === 'string' && check0.json.explanation.length > 5);
      subBody = { answers: ['B', 'B', 'C', 'B'], elapsedSeconds: 22 };
    } else {
      subBody = { answers: [], elapsedSeconds: 15 };
    }

    const subRes = await reqJson(`/api/arena/session/${sid}/submit`, {
      method: 'POST',
      cookie: stuCookie,
      body: subBody
    });
    assert.equal(subRes.status, 201, `Submit failed for ${gameId}`);
    assert.ok(typeof subRes.json.result.score === 'number');

    // Replay / double submission must be blocked (400)
    const dupRes = await reqJson(`/api/arena/session/${sid}/submit`, {
      method: 'POST',
      cookie: stuCookie,
      body: subBody
    });
    assert.equal(dupRes.status, 400);
  }

  // Invalid / spoofed 2048 payload must be scored 0 (anti-cheat rejection)
  const spoofStart = await reqJson('/api/arena/session/start', {
    method: 'POST',
    cookie: stuCookie,
    body: { gameId: '2048', difficulty: 'HARD' }
  });
  const spoofSub = await reqJson(`/api/arena/session/${spoofStart.json.session.id}/submit`, {
    method: 'POST',
    cookie: stuCookie,
    body: { board: [[999, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], gameScore: 999999, movesCount: 1, elapsedSeconds: 1 }
  });
  assert.equal(spoofSub.status, 201);
  assert.equal(spoofSub.json.result.score, 0);

  // Verify student dashboard reflects real DB history, XP, streak, badges & leaderboard
  const dash2 = await reqJson('/api/arena/dashboard', { cookie: stuCookie });
  assert.equal(dash2.status, 200);
  assert.ok(dash2.json.stats.gamesPlayed >= 11);
  assert.ok(dash2.json.profile.totalXp > 0);
  assert.ok(dash2.json.profile.currentStreak >= 1);
  assert.ok(dash2.json.profile.earnedBadges.includes('sudoku_solver'));
  assert.ok(dash2.json.profile.earnedBadges.includes('tile_512'));
  assert.ok(dash2.json.leaderboard.some((r) => r.username === 'alice'));

  // Verify Admin Arena Analytics returns live aggregated counts across all 10 games
  const admArena = await reqJson('/api/admin/arena/overview', { cookie: admCookie });
  assert.equal(admArena.status, 200);
  assert.ok(admArena.json.summary.totalPlays >= 11);
  assert.ok(admArena.json.summary.activePlayers >= 1);
  assert.equal(admArena.json.gameStats.length, 10);
  assert.ok(admArena.json.leaderboard.length >= 1);
});
