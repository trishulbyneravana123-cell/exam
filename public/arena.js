(function attachMindArena(global) {
  const arenaState = {
    studentDashboard: null,
    adminAnalytics: null,
    selectedCategory: 'ALL',
    active: null // { screen: 'briefing'|'playing'|'result', game, difficulty, gridSize, isDailyChallenge, session, challenge, runtime, resultData, timerId, trialTimeoutId }
  };

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtSec(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function clearArenaTimers() {
    const a = arenaState.active;
    if (!a) return;
    if (a.timerId) { clearInterval(a.timerId); a.timerId = null; }
    if (a.trialTimeoutId) { clearTimeout(a.trialTimeoutId); a.trialTimeoutId = null; }
    if (a.keyHandler) { window.removeEventListener('keydown', a.keyHandler); a.keyHandler = null; }
  }

  function renderShapeSvg(spec = {}, size = 44) {
    const shape = spec.shape || 'circle';
    const color = spec.color || '#38BDF8';
    const rot = Number(spec.rot) || 0;
    const filled = spec.filled !== false;
    const fillAttr = filled ? color : 'none';
    const strokeAttr = color;

    if (shape === 'dots') {
      const cnt = Math.max(1, Math.min(6, Number(spec.dots) || 1));
      const positions = [
        [14, 14], [34, 14], [14, 34], [34, 34], [24, 24], [24, 8]
      ];
      return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${positions.slice(0, cnt).map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="5.2" fill="${color}"/>`).join('')}</svg>`;
    }

    let inner = '';
    if (shape === 'circle') {
      inner = `<circle cx="24" cy="24" r="14" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="3"/>`;
    } else if (shape === 'square') {
      inner = `<rect x="10" y="10" width="28" height="28" rx="4" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="3"/>`;
    } else if (shape === 'diamond') {
      inner = `<polygon points="24,6 42,24 24,42 6,24" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="3"/>`;
    } else if (shape === 'triangle') {
      inner = `<polygon points="24,7 41,39 7,39" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="3"/>`;
    } else if (shape === 'hexagon') {
      inner = `<polygon points="24,6 39,15 39,33 24,42 9,33 9,15" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="3"/>`;
    } else if (shape === 'arrow') {
      inner = `<path d="M24 7 L37 21 H29 V41 H19 V21 H11 Z" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2"/>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(${rot} 24 24)">${inner}</g></svg>`;
  }

  function solveSudokuClient(clues) {
    const size = clues.length;
    const boxRows = 2;
    const boxCols = size === 6 ? 3 : 2;
    const grid = clues.map((r) => [...r]);
    function ok(r, c, num) {
      for (let i = 0; i < size; i += 1) if (grid[r][i] === num || grid[i][c] === num) return false;
      const br = Math.floor(r / boxRows) * boxRows;
      const bc = Math.floor(c / boxCols) * boxCols;
      for (let dr = 0; dr < boxRows; dr += 1) {
        for (let dc = 0; dc < boxCols; dc += 1) if (grid[br + dr][bc + dc] === num) return false;
      }
      return true;
    }
    function walk(pos) {
      if (pos === size * size) return true;
      const r = Math.floor(pos / size);
      const c = pos % size;
      if (grid[r][c] > 0) return walk(pos + 1);
      for (let n = 1; n <= size; n += 1) {
        if (ok(r, c, n)) {
          grid[r][c] = n;
          if (walk(pos + 1)) return true;
          grid[r][c] = 0;
        }
      }
      return false;
    }
    walk(0);
    return grid;
  }

  // ---------------- DASHBOARD HUB ----------------
  async function loadStudentArena(ctx) {
    arenaState.studentDashboard = await ctx.api('/api/arena/dashboard');
  }

  function renderStudentArena(container, ctx) {
    if (arenaState.active) {
      renderActiveArenaScreen(container, ctx);
      return;
    }
    const dash = arenaState.studentDashboard;
    if (!dash) {
      container.innerHTML = `<div class="panel-loader"><div class="boot-spinner" aria-hidden="true"></div><div>Loading Mind Arena...</div></div>`;
      loadStudentArena(ctx).then(() => {
        if (arenaState.studentDashboard) renderStudentArena(container, ctx);
      }).catch((err) => ctx.uiAlert({ title: 'Mind Arena Unavailable', message: err.message }));
      return;
    }

    const { games, badgesCatalog, dailyChallenge, profile, stats, personalBests = {}, recentHistory = [], leaderboard = [] } = dash;
    const categories = ['ALL', ...new Set(games.map((g) => g.category))];
    const filteredGames = games.filter((g) => arenaState.selectedCategory === 'ALL' || g.category === arenaState.selectedCategory);
    const ownedSet = new Set(profile.earnedBadges || []);

    container.innerHTML = `
      <div class="arena-stage">
        <div class="arena-hero">
          <div>
            <div class="arena-kicker">MIND ARENA — BRAIN TRAINING ZONE</div>
            <h2>Train Your Brain. Challenge Your Limits.</h2>
            <p>Welcome back, <strong>${esc(ctx.user.fullName)}</strong>! Sharpen logic, memory, reflexes &amp; quantitative speed through 10 verified IQ challenges.</p>
          </div>
          <div class="arena-daily-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span class="arena-cat-tag">${dailyChallenge.completedToday ? 'COMPLETED TODAY' : 'DAILY CHALLENGE (+50 XP)'}</span>
              <span style="font-size:11px;color:#93C5FD;font-weight:700;">${esc(dailyChallenge.date)}</span>
            </div>
            <strong style="font-size:15px;color:#fff;">${esc(dailyChallenge.gameName)}</strong>
            <span style="font-size:12px;color:#CBD5E1;">Difficulty: <strong>${esc(dailyChallenge.difficulty)}</strong> • Category: ${esc(dailyChallenge.category)}</span>
            <button type="button" class="arena-btn-play" id="btn-daily-play">${dailyChallenge.completedToday ? 'Replay Daily Challenge' : 'Play Daily Challenge'}</button>
          </div>
        </div>

        <div class="arena-kpi-grid">
          <div class="arena-stat-card">
            <span class="arena-stat-label">Total Brain XP</span>
            <span class="arena-stat-val tabular-nums">${profile.totalXp}</span>
            <span class="arena-stat-sub">${ownedSet.size}/${badgesCatalog.length} Badges Unlocked</span>
          </div>
          <div class="arena-stat-card">
            <span class="arena-stat-label">Games Played</span>
            <span class="arena-stat-val tabular-nums">${stats.gamesPlayed}</span>
            <span class="arena-stat-sub">${stats.gamesCompleted} completed</span>
          </div>
          <div class="arena-stat-card">
            <span class="arena-stat-label">Highest Brain Score</span>
            <span class="arena-stat-val tabular-nums">${stats.highestScore}</span>
            <span class="arena-stat-sub">Avg score: ${stats.averageScore}</span>
          </div>
          <div class="arena-stat-card">
            <span class="arena-stat-label">Daily Streak</span>
            <span class="arena-stat-val tabular-nums">${profile.currentStreak} day${profile.currentStreak === 1 ? '' : 's'}</span>
            <span class="arena-stat-sub">Best streak: ${profile.longestStreak} day${profile.longestStreak === 1 ? '' : 's'}</span>
          </div>
        </div>

        <div class="arena-card">
          <div class="card-header">
            <div>
              <h3 class="arena-card-title">Cognitive Mini-Games (10)</h3>
              <p class="arena-card-sub">All scores are computed and validated server-side against mistakes and speed</p>
            </div>
            <div class="arena-cat-pills">
              ${categories.map((c) => `<button type="button" class="arena-pill-btn ${arenaState.selectedCategory === c ? 'active' : ''}" data-arena-cat="${esc(c)}">${esc(c === 'ALL' ? 'All Categories' : c)}</button>`).join('')}
            </div>
          </div>
          <div class="arena-games-grid">
            ${filteredGames.map((g) => {
              const pb = personalBests[g.id];
              return `
                <div class="arena-game-card">
                  <div class="arena-game-head">
                    <strong style="font-size:15.5px;color:#fff;">${esc(g.name)}</strong>
                    <span class="arena-cat-tag">${esc(g.category)}</span>
                  </div>
                  <p style="margin:0;font-size:12.5px;color:#CBD5E1;line-height:1.45;">${esc(g.tagline)}</p>
                  <div style="margin-top:auto;padding-top:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span style="font-size:11.5px;color:#93C5FD;font-weight:700;">${pb ? `Best: ${pb.bestScore} (${pb.plays}×)` : 'Not played yet'}</span>
                    <button type="button" class="arena-btn-play" data-launch-game="${g.id}">Play Now</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="arena-card">
          <div class="card-header">
            <div>
              <h3 class="arena-card-title">Achievement Badges</h3>
              <p class="arena-card-sub">Unlock milestones through accuracy, streaks, reflexes &amp; mastery</p>
            </div>
          </div>
          <div class="arena-badges-grid">
            ${badgesCatalog.map((b) => {
              const isOwned = ownedSet.has(b.id);
              return `
                <div class="arena-badge-tile ${isOwned ? 'unlocked' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
                    <strong style="font-size:13px;color:#fff;">${esc(b.name)}</strong>
                    <span style="font-size:10px;font-weight:800;color:${isOwned ? '#34D399' : '#94A3B8'};">${isOwned ? 'UNLOCKED' : 'LOCKED'}</span>
                  </div>
                  <div style="font-size:11.5px;color:#CBD5E1;">${esc(b.desc)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="charts-grid-equal">
          <div class="arena-card">
            <div class="card-header">
              <div>
                <h3 class="arena-card-title">Recent Game History</h3>
                <p class="arena-card-sub">Your latest completed and practice runs</p>
              </div>
              <button type="button" class="arena-btn-ghost" id="btn-arena-refresh">Refresh</button>
            </div>
            <div class="table-wrap arena-table-dark">
              <table>
                <thead><tr><th>Game</th><th>Diff</th><th>Score</th><th>XP</th><th>Result</th><th>Time</th></tr></thead>
                <tbody>
                  ${recentHistory.length === 0 ? '<tr><td colspan="6">Play any game above to record your first score!</td></tr>' : recentHistory.map((h) => `
                    <tr>
                      <td><strong>${esc(h.gameName)}</strong>${h.isDailyChallenge ? ' <span class="arena-cat-tag">Daily</span>' : ''}</td>
                      <td>${esc(h.difficulty)}</td>
                      <td><strong>${h.score}</strong></td>
                      <td>+${h.xpEarned}</td>
                      <td><span class="badge ${h.completed ? 'badge-success' : 'badge-warning'}">${h.completed ? 'DONE' : 'PARTIAL'}</span></td>
                      <td>${fmtSec(h.timeTakenSeconds)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="arena-card">
            <div class="card-header">
              <div>
                <h3 class="arena-card-title">Student Leaderboard</h3>
                <p class="arena-card-sub">Live campus rankings by Brain XP &amp; Peak Score</p>
              </div>
            </div>
            <div class="table-wrap arena-table-dark">
              <table>
                <thead><tr><th>Rank</th><th>Student</th><th>USN</th><th>Total XP</th><th>Streak</th><th>Best</th></tr></thead>
                <tbody>
                  ${leaderboard.length === 0 ? '<tr><td colspan="6">No leaderboard entries yet. Claim rank #1!</td></tr>' : leaderboard.map((row) => `
                    <tr>
                      <td><strong>#${row.rank}</strong></td>
                      <td><strong>${esc(row.fullName)}</strong></td>
                      <td>${esc(row.usn || '—')}</td>
                      <td><strong>${row.totalXp} XP</strong></td>
                      <td>${row.currentStreak}d</td>
                      <td>${row.highestScore}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-arena-cat]').forEach((btn) => {
      btn.onclick = () => {
        arenaState.selectedCategory = btn.dataset.arenaCat;
        renderStudentArena(container, ctx);
      };
    });
    container.querySelectorAll('[data-launch-game]').forEach((btn) => {
      btn.onclick = () => openGameBriefing(games.find((g) => g.id === btn.dataset.launchGame), false, container, ctx);
    });
    document.getElementById('btn-daily-play').onclick = () => {
      const target = games.find((g) => g.id === dailyChallenge.gameId);
      if (target) openGameBriefing(target, true, container, ctx, dailyChallenge.difficulty);
    };
    document.getElementById('btn-arena-refresh').onclick = async () => {
      await loadStudentArena(ctx);
      renderStudentArena(container, ctx);
    };
  }

  function openGameBriefing(game, isDaily, container, ctx, lockedDifficulty = 'EASY') {
    clearArenaTimers();
    arenaState.active = {
      screen: 'briefing',
      game,
      difficulty: isDaily ? lockedDifficulty : 'EASY',
      gridSize: 4,
      isDailyChallenge: isDaily,
      session: null,
      challenge: null,
      runtime: null,
      resultData: null,
      paused: false
    };
    renderActiveArenaScreen(container, ctx);
  }

  function renderActiveArenaScreen(container, ctx) {
    const a = arenaState.active;
    if (!a) return;

    if (a.screen === 'briefing') {
      const pb = arenaState.studentDashboard?.personalBests?.[a.game.id];
      container.innerHTML = `
        <div class="arena-stage">
          <div class="arena-play-header">
            <div>
              <div class="arena-kicker">${esc(a.game.category)}${a.isDailyChallenge ? ' • DAILY CHALLENGE (+50 XP)' : ''}</div>
              <h2 style="margin:0;font-size:22px;color:#fff;">${esc(a.game.name)}</h2>
            </div>
            <button type="button" class="arena-btn-ghost" id="btn-brief-back">← Back to Hub</button>
          </div>
          <div class="arena-card" style="max-width:680px;width:100%;margin:0 auto;">
            <h3 class="arena-card-title" style="margin-bottom:8px;">Game Briefing &amp; Instructions</h3>
            <p style="color:#CBD5E1;line-height:1.6;margin:0 0 14px;">${esc(a.game.description)}</p>
            <ul style="color:#CBD5E1;line-height:1.7;font-size:13px;padding-left:18px;margin:0 0 18px;">
              <li><strong>Scoring Rules:</strong> Accuracy, completion speed, and difficulty multiplier boost your score; mistakes and random guessing reduce points.</li>
              <li><strong>Personal Best:</strong> ${pb ? `${pb.bestScore} pts across ${pb.plays} run(s)` : 'First attempt — set your baseline!'}</li>
            </ul>

            <div class="field-group">
              <label style="color:#93C5FD;">Select Difficulty ${a.isDailyChallenge ? '(Locked for Daily Challenge)' : ''}</label>
              <div class="arena-cat-pills">
                ${['EASY', 'MEDIUM', 'HARD'].map((d) => `
                  <button type="button" class="arena-pill-btn ${a.difficulty === d ? 'active' : ''}" data-pick-diff="${d}" ${a.isDailyChallenge ? 'disabled' : ''}>${d}</button>
                `).join('')}
              </div>
            </div>

            ${a.game.id === 'sudoku' ? `
              <div class="field-group">
                <label style="color:#93C5FD;">Grid Dimensions</label>
                <div class="arena-cat-pills">
                  <button type="button" class="arena-pill-btn ${a.gridSize === 4 ? 'active' : ''}" data-pick-size="4">4×4 Grid</button>
                  <button type="button" class="arena-pill-btn ${a.gridSize === 6 ? 'active' : ''}" data-pick-size="6">6×6 Grid</button>
                </div>
              </div>` : ''}

            <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px;">
              <button type="button" class="arena-btn-ghost" id="btn-brief-cancel">Cancel</button>
              <button type="button" class="arena-btn-play" id="btn-brief-start">Start Game Now</button>
            </div>
          </div>
        </div>
      `;
      const goBack = () => { arenaState.active = null; renderStudentArena(container, ctx); };
      document.getElementById('btn-brief-back').onclick = goBack;
      document.getElementById('btn-brief-cancel').onclick = goBack;
      container.querySelectorAll('[data-pick-diff]').forEach((b) => {
        b.onclick = () => { a.difficulty = b.dataset.pickDiff; renderActiveArenaScreen(container, ctx); };
      });
      container.querySelectorAll('[data-pick-size]').forEach((b) => {
        b.onclick = () => { a.gridSize = Number(b.dataset.pickSize); renderActiveArenaScreen(container, ctx); };
      });
      document.getElementById('btn-brief-start').onclick = async () => {
        const startBtn = document.getElementById('btn-brief-start');
        startBtn.disabled = true;
        startBtn.textContent = 'Starting...';
        try {
          await launchServerSession(container, ctx);
        } catch (err) {
          startBtn.disabled = false;
          startBtn.textContent = 'Start Game Now';
          ctx.uiAlert({ title: 'Unable to Start Game', message: err.message });
        }
      };
      return;
    }

    if (a.screen === 'result') {
      renderGameResultScreen(container, ctx);
      return;
    }

    // Playing screen dispatcher
    renderPlayingGame(container, ctx);
  }

  async function launchServerSession(container, ctx) {
    const a = arenaState.active;
    clearArenaTimers();
    const res = await ctx.api('/api/arena/session/start', {
      method: 'POST',
      body: {
        gameId: a.game.id,
        difficulty: a.difficulty,
        gridSize: a.gridSize,
        isDailyChallenge: a.isDailyChallenge
      }
    });
    a.screen = 'playing';
    a.session = res.session;
    a.challenge = res.challenge;
    a.paused = false;
    a.elapsedSeconds = 0;

    // Initialize runtime state per game
    const gid = a.game.id;
    if (gid === 'sudoku') {
      const board = res.challenge.puzzle.map((r) => [...r]);
      const solvedRef = solveSudokuClient(res.challenge.puzzle);
      a.runtime = { board, solvedRef, selected: null, mistakes: 0, hintsUsed: 0, conflicts: new Set() };
    } else if (['sequence', 'oddoneout', 'pattern', 'scramble', 'riddles', 'math'].includes(gid)) {
      const count = res.challenge.items.length;
      const countdown = gid === 'scramble' || gid === 'math'
        ? (a.difficulty === 'EASY' ? 90 : a.difficulty === 'MEDIUM' ? 75 : 65)
        : null;
      a.runtime = {
        index: 0,
        answers: Array(count).fill(''),
        hintsUsed: 0,
        revealedLetters: {},
        riddleFeedback: null,
        countdownRemaining: countdown
      };
    } else if (gid === 'memory') {
      a.runtime = { flipped: [], matched: new Set(), moves: 0, lock: false };
    } else if (gid === '2048') {
      const board = Array.from({ length: 4 }, () => Array(4).fill(0));
      spawn2048Tile(board);
      spawn2048Tile(board);
      a.runtime = { board, score: 0, movesCount: 0, gameOver: false };
    } else if (gid === 'reaction') {
      a.runtime = {
        trialIndex: -1,
        showing: false,
        shownAtMs: 0,
        rounds: Array(res.challenge.trials.length).fill(null),
        lastReactionMs: null,
        waitingText: 'Get ready... Click Start Trial when prepared!'
      };
    }

    a.timerId = setInterval(() => {
      if (!arenaState.active || arenaState.active.screen !== 'playing' || arenaState.active.paused) return;
      arenaState.active.elapsedSeconds += 1;
      const timerEl = document.getElementById('arena-hud-timer');
      if (arenaState.active.runtime && arenaState.active.runtime.countdownRemaining !== null && arenaState.active.runtime.countdownRemaining !== undefined) {
        arenaState.active.runtime.countdownRemaining = Math.max(0, arenaState.active.runtime.countdownRemaining - 1);
        if (timerEl) timerEl.textContent = `Left ${fmtSec(arenaState.active.runtime.countdownRemaining)}`;
        if (arenaState.active.runtime.countdownRemaining <= 0) {
          finishAndSubmitGame(container, ctx, buildSubmitPayload(arenaState.active));
        }
      } else if (timerEl) {
        timerEl.textContent = fmtSec(arenaState.active.elapsedSeconds);
      }
    }, 1000);

    renderActiveArenaScreen(container, ctx);
    if (gid === 'reaction') scheduleNextReactionTrial(container, ctx);
  }

  function spawn2048Tile(board) {
    const empties = [];
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) if (board[r][c] === 0) empties.push([r, c]);
    }
    if (empties.length === 0) return false;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    board[r][c] = Math.random() < 0.9 ? 2 : 4;
    return true;
  }

  function slideLine2048(line) {
    const nums = line.filter((v) => v > 0);
    let gained = 0;
    for (let i = 0; i < nums.length - 1; i += 1) {
      if (nums[i] === nums[i + 1]) {
        nums[i] *= 2;
        gained += nums[i];
        nums.splice(i + 1, 1);
      }
    }
    while (nums.length < 4) nums.push(0);
    return { next: nums, gained };
  }

  function canMove2048(board) {
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        if (board[r][c] === 0) return true;
        if (c < 3 && board[r][c] === board[r][c + 1]) return true;
        if (r < 3 && board[r][c] === board[r + 1][c]) return true;
      }
    }
    return false;
  }

  function move2048(dir, container, ctx) {
    const a = arenaState.active;
    if (!a || a.game.id !== '2048' || a.paused || a.runtime.gameOver) return;
    const b = a.runtime.board.map((r) => [...r]);
    let changed = false;
    let totalGained = 0;

    if (dir === 'LEFT' || dir === 'RIGHT') {
      for (let r = 0; r < 4; r += 1) {
        const line = dir === 'LEFT' ? b[r] : [...b[r]].reverse();
        const { next, gained } = slideLine2048(line);
        const finalLine = dir === 'LEFT' ? next : next.reverse();
        for (let c = 0; c < 4; c += 1) if (b[r][c] !== finalLine[c]) changed = true;
        b[r] = finalLine;
        totalGained += gained;
      }
    } else {
      for (let c = 0; c < 4; c += 1) {
        const col = [b[0][c], b[1][c], b[2][c], b[3][c]];
        const line = dir === 'UP' ? col : [...col].reverse();
        const { next, gained } = slideLine2048(line);
        const finalCol = dir === 'UP' ? next : next.reverse();
        for (let r = 0; r < 4; r += 1) if (b[r][c] !== finalCol[r]) changed = true;
        for (let r = 0; r < 4; r += 1) b[r][c] = finalCol[r];
        totalGained += gained;
      }
    }
    if (!changed) return;
    spawn2048Tile(b);
    a.runtime.board = b;
    a.runtime.score += totalGained;
    a.runtime.movesCount += 1;
    if (!canMove2048(b)) {
      a.runtime.gameOver = true;
    }
    renderPlayingGame(container, ctx);
  }

  function scheduleNextReactionTrial(container, ctx) {
    const a = arenaState.active;
    if (!a || a.game.id !== 'reaction' || a.screen !== 'playing') return;
    const trials = a.challenge.trials;
    const nextIdx = a.runtime.trialIndex + 1;
    if (nextIdx >= trials.length) {
      finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
      return;
    }
    a.runtime.trialIndex = nextIdx;
    a.runtime.showing = false;
    a.runtime.waitingText = `Trial ${nextIdx + 1}/${trials.length} — Watch closely...`;
    renderPlayingGame(container, ctx);

    a.trialTimeoutId = setTimeout(() => {
      if (!arenaState.active || arenaState.active.screen !== 'playing') return;
      a.runtime.showing = true;
      a.runtime.shownAtMs = performance.now();
      renderPlayingGame(container, ctx);

      a.trialTimeoutId = setTimeout(() => {
        if (!arenaState.active || arenaState.active.screen !== 'playing') return;
        if (!a.runtime.rounds[nextIdx]) {
          a.runtime.rounds[nextIdx] = { clicked: false, reactionMs: null };
        }
        scheduleNextReactionTrial(container, ctx);
      }, 1150);
    }, trials[nextIdx].delayMs);
  }

  function buildSubmitPayload(a) {
    const gid = a.game.id;
    const rt = a.runtime || {};
    if (gid === 'sudoku') {
      return { board: rt.board, mistakes: rt.mistakes, hintsUsed: rt.hintsUsed, elapsedSeconds: a.elapsedSeconds };
    }
    if (['sequence', 'oddoneout', 'pattern', 'scramble', 'riddles', 'math'].includes(gid)) {
      return { answers: rt.answers, hintsUsed: rt.hintsUsed || 0, elapsedSeconds: a.elapsedSeconds };
    }
    if (gid === 'memory') {
      return { matchedPairs: rt.matched.size, moves: rt.moves, elapsedSeconds: a.elapsedSeconds };
    }
    if (gid === '2048') {
      return { board: rt.board, gameScore: rt.score, movesCount: rt.movesCount, elapsedSeconds: a.elapsedSeconds };
    }
    return { rounds: rt.rounds, elapsedSeconds: a.elapsedSeconds };
  }

  async function finishAndSubmitGame(container, ctx, payload) {
    const a = arenaState.active;
    if (!a || a.submitting) return;
    a.submitting = true;
    clearArenaTimers();
    try {
      const resp = await ctx.api(`/api/arena/session/${a.session.id}/submit`, {
        method: 'POST',
        body: payload
      });
      a.screen = 'result';
      a.submitting = false;
      a.resultData = resp;
      await loadStudentArena(ctx).catch(() => {});
      renderActiveArenaScreen(container, ctx);
    } catch (err) {
      a.submitting = false;
      ctx.uiAlert({ title: 'Score Submission Error', message: err.message });
    }
  }

  function renderGameResultScreen(container, ctx) {
    const a = arenaState.active;
    const { result, profile } = a.resultData;
    const nextDiff = a.difficulty === 'EASY' ? 'MEDIUM' : 'HARD';
    const showLevelUp = result.completed && a.difficulty !== 'HARD';

    container.innerHTML = `
      <div class="arena-stage">
        <div class="arena-play-header">
          <div>
            <div class="arena-kicker">${result.completed ? 'CHALLENGE COMPLETE' : 'SESSION RECORDED'}</div>
            <h2 style="margin:0;color:#fff;">${esc(a.game.name)} (${esc(a.difficulty)})</h2>
          </div>
          <button type="button" class="arena-btn-ghost" id="btn-res-hub">← Mind Arena Hub</button>
        </div>

        <div class="arena-card" style="max-width:740px;width:100%;margin:0 auto;">
          <div style="text-align:center;padding:8px 0 18px;border-bottom:1px solid rgba(148,163,184,0.2);">
            <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;color:#38BDF8;text-transform:uppercase;">FINAL BRAIN SCORE</div>
            <div class="tabular-nums" style="font-size:52px;font-weight:900;color:#FFFFFF;line-height:1.1;margin:6px 0;">${result.score}</div>
            <p style="margin:0;color:#CBD5E1;font-size:14px;">${esc(result.feedback)}</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px;">
              <span class="arena-hud-chip">+${result.xpEarned} Brain XP</span>
              ${result.dailyBonusAwarded ? '<span class="arena-cat-tag">+50 Daily Challenge Bonus!</span>' : ''}
              <span class="arena-hud-chip">Streak: ${profile.currentStreak}d</span>
              <span class="arena-hud-chip">Time: ${fmtSec(result.timeTakenSeconds)}</span>
            </div>
          </div>

          ${(profile.newlyUnlockedBadges || []).length > 0 ? `
            <div style="margin-top:16px;">
              <h4 style="margin:0 0 8px;color:#34D399;font-size:13px;">New Achievement Badge(s) Unlocked!</h4>
              <div class="arena-badges-grid">
                ${profile.newlyUnlockedBadges.map((b) => `
                  <div class="arena-badge-tile unlocked">
                    <strong style="color:#fff;">${esc(b.name)}</strong>
                    <div style="font-size:11.5px;color:#CBD5E1;">${esc(b.desc)}</div>
                  </div>
                `).join('')}
              </div>
            </div>` : ''}

          ${Array.isArray(result.breakdown) && result.breakdown.length > 0 ? `
            <div style="margin-top:16px;">
              <h4 style="margin:0 0 8px;color:#93C5FD;font-size:13px;">Round Breakdown</h4>
              <div class="table-wrap arena-table-dark">
                <table>
                  <thead><tr><th>#</th><th>Your Answer</th><th>Correct Answer</th><th>Outcome</th></tr></thead>
                  <tbody>
                    ${result.breakdown.map((b) => `
                      <tr>
                        <td>#${b.index}</td>
                        <td>${esc(b.userAnswer || '—')}</td>
                        <td><strong>${esc(b.correctAnswer)}</strong></td>
                        <td><span class="badge ${b.isCorrect ? 'badge-success' : 'badge-danger'}">${b.isCorrect ? 'CORRECT' : 'WRONG'}</span></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>` : ''}

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:20px;">
            <button type="button" class="arena-btn-ghost" id="btn-res-back2hub">Back to Hub</button>
            <button type="button" class="arena-btn-play" id="btn-play-again">Play Again (${esc(a.difficulty)})</button>
            ${showLevelUp ? `<button type="button" class="arena-btn-play" id="btn-level-up">Challenge ${nextDiff} →</button>` : ''}
          </div>
        </div>
      </div>
    `;

    const back = () => { arenaState.active = null; renderStudentArena(container, ctx); };
    document.getElementById('btn-res-hub').onclick = back;
    document.getElementById('btn-res-back2hub').onclick = back;
    document.getElementById('btn-play-again').onclick = () => launchServerSession(container, ctx).catch((e) => ctx.uiAlert({ title: 'Error', message: e.message }));
    const upBtn = document.getElementById('btn-level-up');
    if (upBtn) {
      upBtn.onclick = () => {
        a.difficulty = nextDiff;
        a.isDailyChallenge = false;
        launchServerSession(container, ctx).catch((e) => ctx.uiAlert({ title: 'Error', message: e.message }));
      };
    }
  }

  function renderPlayingGame(container, ctx) {
    const a = arenaState.active;
    const gid = a.game.id;
    const rt = a.runtime;

    const timerText = rt.countdownRemaining !== null && rt.countdownRemaining !== undefined
      ? `Left ${fmtSec(rt.countdownRemaining)}`
      : fmtSec(a.elapsedSeconds);

    let bodyHtml = '';
    if (gid === 'sudoku') {
      const size = a.challenge.gridSize;
      const boxCols = a.challenge.boxCols;
      const clues = a.challenge.puzzle;
      const board = rt.board;
      const filledCount = board.flat().filter((v) => v > 0).length;
      bodyHtml = `
        <div class="arena-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
            <div class="arena-hud">
              <span class="arena-hud-chip">Mistakes: ${rt.mistakes}</span>
              <span class="arena-hud-chip">Hints: ${rt.hintsUsed}</span>
              <span class="arena-hud-chip">Filled: ${filledCount}/${size * size}</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="arena-btn-ghost" id="btn-sdk-hint">Hint</button>
              <button type="button" class="arena-btn-ghost" id="btn-sdk-new">New Puzzle</button>
              <button type="button" class="arena-btn-play" id="btn-sdk-submit">Check Solution</button>
            </div>
          </div>
          <div class="sudoku-board" style="grid-template-columns:repeat(${size}, 1fr);">
            ${board.map((row, r) => row.map((val, c) => {
              const isClue = clues[r][c] > 0;
              const isSel = rt.selected && rt.selected[0] === r && rt.selected[1] === c;
              const isConf = rt.conflicts.has(`${r},${c}`);
              const rightGap = (c + 1) % boxCols === 0 && c < size - 1 ? 'sudoku-subgrid-right' : '';
              const botGap = (r + 1) % 2 === 0 && r < size - 1 ? 'sudoku-subgrid-bottom' : '';
              return `<button type="button" class="sudoku-cell ${isClue ? 'clue' : ''} ${isSel ? 'selected' : ''} ${isConf ? 'conflict' : ''} ${rightGap} ${botGap}" data-sdk-cell="${r},${c}">${val > 0 ? val : ''}</button>`;
            }).join('')).join('')}
          </div>
          <div class="sudoku-numpad">
            ${Array.from({ length: size }, (_, i) => i + 1).map((n) => `<button type="button" class="sudoku-num-btn" data-sdk-num="${n}">${n}</button>`).join('')}
            <button type="button" class="sudoku-num-btn" data-sdk-num="0">Clear</button>
          </div>
        </div>
      `;
    } else if (gid === 'memory') {
      const { cols, pairCount, deck } = a.challenge;
      bodyHtml = `
        <div class="arena-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
            <div class="arena-hud">
              <span class="arena-hud-chip">Matched: ${rt.matched.size}/${pairCount}</span>
              <span class="arena-hud-chip">Moves: ${rt.moves}</span>
            </div>
            <button type="button" class="arena-btn-ghost" id="btn-mem-restart">Restart Deck</button>
          </div>
          <div class="mem-grid" style="grid-template-columns:repeat(${cols}, 1fr);">
            ${deck.map((sym, idx) => {
              const isMatched = rt.matched.has(sym);
              const isFlipped = isMatched || rt.flipped.includes(idx);
              return `<button type="button" class="mem-card ${isMatched ? 'matched' : (isFlipped ? 'flipped' : '')}" data-mem-idx="${idx}">${isFlipped ? esc(sym) : '?'}</button>`;
            }).join('')}
          </div>
        </div>
      `;
    } else if (gid === '2048') {
      const maxTile = Math.max(0, ...rt.board.flat());
      bodyHtml = `
        <div class="arena-card" style="text-align:center;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
            <div class="arena-hud">
              <span class="arena-hud-chip">Score: ${rt.score}</span>
              <span class="arena-hud-chip">Peak Tile: ${maxTile}</span>
              <span class="arena-hud-chip">Moves: ${rt.movesCount}</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="arena-btn-ghost" id="btn-2048-restart">Restart</button>
              <button type="button" class="arena-btn-play" id="btn-2048-save">Finish &amp; Save Score</button>
            </div>
          </div>
          ${rt.gameOver ? '<div class="alert alert-error" style="max-width:360px;margin:0 auto 12px;">No valid moves left! Click Finish &amp; Save Score.</div>' : ''}
          <div class="g2048-board" id="g2048-swipe-area">
            ${rt.board.flat().map((v) => `<div class="g2048-tile v-${v}">${v > 0 ? v : ''}</div>`).join('')}
          </div>
          <div class="g2048-dpad">
            <div></div><button type="button" class="sudoku-num-btn" data-2048-dir="UP">↑</button><div></div>
            <button type="button" class="sudoku-num-btn" data-2048-dir="LEFT">←</button>
            <button type="button" class="sudoku-num-btn" data-2048-dir="DOWN">↓</button>
            <button type="button" class="sudoku-num-btn" data-2048-dir="RIGHT">→</button>
          </div>
          <p style="margin:10px 0 0;font-size:12px;color:#94A3B8;">Use Arrow Keys, WASD, Swipe gesture, or D-Pad buttons.</p>
        </div>
      `;
    } else if (gid === 'reaction') {
      const idx = rt.trialIndex;
      const currentTrial = idx >= 0 ? a.challenge.trials[idx] : null;
      const total = a.challenge.trials.length;
      bodyHtml = `
        <div class="arena-card" style="text-align:center;">
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <span class="arena-hud-chip">Target Symbol: <strong style="font-size:18px;color:#38BDF8;">${esc(a.challenge.target)}</strong></span>
            <span class="arena-hud-chip">Trial: ${Math.max(0, idx + 1)} / ${total}</span>
            ${rt.lastReactionMs ? `<span class="arena-hud-chip">Last Reflex: ${rt.lastReactionMs} ms</span>` : ''}
          </div>
          <div class="reaction-pad ${rt.showing ? 'signal-live' : ''}" id="reaction-tap-pad" role="button" tabindex="0">
            ${rt.showing && currentTrial
              ? `<div class="reaction-glyph">${esc(currentTrial.symbol)}</div><div style="font-size:13px;color:#CBD5E1;">Tap NOW if this matches ${esc(a.challenge.target)}!</div>`
              : `<div style="font-size:15px;font-weight:700;color:#93C5FD;">${esc(rt.waitingText)}</div>`}
          </div>
          <p style="margin:12px 0 0;font-size:12px;color:#94A3B8;">Press Spacebar or tap the pad ONLY when the Target Symbol appears.</p>
        </div>
      `;
    } else if (gid === 'sequence' || gid === 'math') {
      const item = a.challenge.items[rt.index];
      const total = a.challenge.items.length;
      const pct = Math.round(((rt.index + 1) * 100) / total);
      bodyHtml = `
        <div class="arena-card" style="max-width:680px;width:100%;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="arena-hud-chip">Question ${rt.index + 1} of ${total}</span>
            <span style="font-size:12px;color:#93C5FD;font-weight:700;">${pct}% Complete</span>
          </div>
          <div class="exam-progress-bar" style="margin-bottom:18px;"><div class="exam-progress-fill" style="width:${pct}%"></div></div>
          ${gid === 'sequence'
            ? `<div class="pattern-seq-row">${item.sequence.map((n) => `<div class="pattern-box" style="font-size:20px;">${esc(n)}</div>`).join('')}</div>`
            : `<h2 style="text-align:center;font-size:28px;color:#fff;margin:10px 0 22px;">${esc(item.expression)}</h2>`}
          <div class="grid-2" style="gap:10px;">
            ${item.options.map((opt, idx) => `
              <button type="button" class="arena-opt-btn" data-mcq-pick="${esc(opt)}">
                <span class="opt-key">${['A', 'B', 'C', 'D'][idx]}</span>
                <span>${esc(opt)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (gid === 'oddoneout') {
      const item = a.challenge.items[rt.index];
      const total = a.challenge.items.length;
      const pct = Math.round(((rt.index + 1) * 100) / total);
      bodyHtml = `
        <div class="arena-card" style="max-width:700px;width:100%;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="arena-hud-chip">Round ${rt.index + 1} of ${total}</span>
            <span style="font-size:12px;color:#93C5FD;font-weight:700;">${pct}%</span>
          </div>
          <div class="exam-progress-bar" style="margin-bottom:16px;"><div class="exam-progress-fill" style="width:${pct}%"></div></div>
          <h3 style="margin:0 0 16px;text-align:center;color:#fff;">${esc(item.prompt)}</h3>
          <div class="pattern-choice-grid">
            ${item.choices.map((ch, idx) => `
              <button type="button" class="pattern-choice-btn" data-odd-pick="${idx}">
                ${ch.kind === 'shape' ? renderShapeSvg(ch, 50) : `<span style="font-size:18px;padding:12px 4px;">${esc(ch.text)}</span>`}
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (gid === 'pattern') {
      const item = a.challenge.items[rt.index];
      const total = a.challenge.items.length;
      const pct = Math.round(((rt.index + 1) * 100) / total);
      bodyHtml = `
        <div class="arena-card" style="max-width:720px;width:100%;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="arena-hud-chip">Pattern ${rt.index + 1} of ${total}</span>
            <span style="font-size:12px;color:#93C5FD;font-weight:700;">${pct}%</span>
          </div>
          <div class="exam-progress-bar" style="margin-bottom:16px;"><div class="exam-progress-fill" style="width:${pct}%"></div></div>
          <p style="margin:0 0 12px;text-align:center;color:#CBD5E1;">Which tile logically completes this visual sequence?</p>
          <div class="pattern-seq-row">
            ${item.sequence.map((s) => `<div class="pattern-box">${renderShapeSvg(s, 46)}</div>`).join('')}
            <div class="pattern-box" style="font-size:24px;border-style:dashed;">?</div>
          </div>
          <div class="pattern-choice-grid">
            ${item.options.map((opt, idx) => `
              <button type="button" class="pattern-choice-btn" data-pat-pick="${idx}">
                ${renderShapeSvg(opt, 46)}
                <span style="font-size:11px;color:#93C5FD;">Option ${['A', 'B', 'C', 'D'][idx]}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (gid === 'scramble') {
      const item = a.challenge.items[rt.index];
      const total = a.challenge.items.length;
      const letters = (rt.customOrder?.[rt.index] || item.scrambled).split('');
      bodyHtml = `
        <div class="arena-card" style="max-width:660px;width:100%;margin:0 auto;text-align:center;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span class="arena-hud-chip">Word ${rt.index + 1} of ${total} (${item.length} letters)</span>
            <button type="button" class="arena-btn-ghost" id="btn-scr-reshuffle">Shuffle Tiles</button>
          </div>
          <div class="scramble-word-box">
            ${letters.map((ch) => `<div class="scramble-tile">${esc(ch)}</div>`).join('')}
          </div>
          <p style="color:#93C5FD;font-size:13px;margin:0 0 14px;">Clue: ${esc(item.hint)}</p>
          <div style="display:flex;gap:8px;max-width:420px;margin:0 auto;">
            <input id="scr-input" class="input" type="text" value="${esc(rt.answers[rt.index] || '')}" placeholder="Type unscrambled word..." autocomplete="off" style="text-transform:uppercase;font-weight:700;" />
            <button type="button" class="arena-btn-play" id="btn-scr-next">${rt.index >= total - 1 ? 'Submit' : 'Next'}</button>
          </div>
        </div>
      `;
    } else if (gid === 'riddles') {
      const item = a.challenge.items[rt.index];
      const total = a.challenge.items.length;
      const fb = rt.riddleFeedback;
      const chosen = rt.answers[rt.index];
      bodyHtml = `
        <div class="arena-card" style="max-width:720px;width:100%;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <span class="arena-hud-chip">Riddle ${rt.index + 1} of ${total}</span>
            <span class="arena-cat-tag">${esc(a.difficulty)}</span>
          </div>
          <h3 style="margin:0 0 18px;font-size:18px;line-height:1.55;color:#fff;">${esc(item.question)}</h3>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${item.options.map((opt, idx) => {
              const key = ['A', 'B', 'C', 'D'][idx];
              return `
                <button type="button" class="arena-opt-btn ${chosen === key ? 'selected' : ''}" data-rid-pick="${key}" ${fb ? 'disabled' : ''}>
                  <span class="opt-key">${key}</span>
                  <span>${esc(opt)}</span>
                </button>
              `;
            }).join('')}
          </div>
          ${fb ? `
            <div class="alert ${fb.isCorrect ? 'alert-success' : 'alert-error'}" style="margin-top:16px;">
              <strong>${fb.isCorrect ? 'Correct Deduction!' : `Not quite — Correct answer is ${esc(fb.correctOption)}.`}</strong>
              <div style="margin-top:4px;">${esc(fb.explanation)}</div>
            </div>
            <div style="display:flex;justify-content:flex-end;margin-top:12px;">
              <button type="button" class="arena-btn-play" id="btn-rid-next">${rt.index >= total - 1 ? 'Finish &amp; See Score' : 'Next Riddle →'}</button>
            </div>` : ''}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="arena-stage">
        <div class="arena-play-header">
          <div>
            <div class="arena-kicker">${esc(a.game.category)} • ${esc(a.difficulty)}</div>
            <h2 style="margin:0;color:#fff;font-size:20px;">${esc(a.game.name)}</h2>
          </div>
          <div class="arena-hud">
            <span class="arena-hud-chip tabular-nums" id="arena-hud-timer">${timerText}</span>
            <button type="button" class="arena-btn-ghost" id="btn-arena-pause">${a.paused ? 'Resume' : 'Pause'}</button>
            <button type="button" class="arena-btn-ghost" id="btn-arena-quit">Quit</button>
          </div>
        </div>
        ${a.paused ? `
          <div class="arena-card" style="text-align:center;padding:40px 20px;">
            <h3 style="margin:0 0 8px;color:#fff;">Session Paused</h3>
            <p style="color:#CBD5E1;margin:0 0 16px;">Take a breather. Resume whenever you are ready.</p>
            <button type="button" class="arena-btn-play" id="btn-arena-resume-main">Resume Challenge</button>
          </div>` : bodyHtml}
      </div>
    `;

    document.getElementById('btn-arena-pause').onclick = () => {
      a.paused = !a.paused;
      renderPlayingGame(container, ctx);
    };
    const resMain = document.getElementById('btn-arena-resume-main');
    if (resMain) resMain.onclick = () => { a.paused = false; renderPlayingGame(container, ctx); };
    document.getElementById('btn-arena-quit').onclick = async () => {
      const ok = await ctx.uiConfirm({ title: 'Leave Game', message: 'Exit current game without finishing?', confirmText: 'Quit Game', danger: true });
      if (ok) {
        clearArenaTimers();
        arenaState.active = null;
        renderStudentArena(container, ctx);
      }
    };

    if (a.paused) return;

    // Bind per-game interactions cleanly
    if (gid === 'sudoku') {
      const size = a.challenge.gridSize;
      const boxCols = a.challenge.boxCols;
      const recomputeConflicts = () => {
        const conf = new Set();
        const b = rt.board;
        for (let r = 0; r < size; r += 1) {
          for (let c = 0; c < size; c += 1) {
            const v = b[r][c];
            if (!v) continue;
            for (let k = 0; k < size; k += 1) {
              if (k !== c && b[r][k] === v) { conf.add(`${r},${c}`); conf.add(`${r},${k}`); }
              if (k !== r && b[k][c] === v) { conf.add(`${r},${c}`); conf.add(`${k},${c}`); }
            }
            const br = Math.floor(r / 2) * 2;
            const bc = Math.floor(c / boxCols) * boxCols;
            for (let dr = 0; dr < 2; dr += 1) {
              for (let dc = 0; dc < boxCols; dc += 1) {
                const rr = br + dr; const cc = bc + dc;
                if ((rr !== r || cc !== c) && b[rr][cc] === v) { conf.add(`${r},${c}`); conf.add(`${rr},${cc}`); }
              }
            }
          }
        }
        rt.conflicts = conf;
      };
      const placeNum = (n) => {
        if (!rt.selected) return;
        const [r, c] = rt.selected;
        if (a.challenge.puzzle[r][c] > 0) return;
        rt.board[r][c] = n;
        recomputeConflicts();
        if (n > 0 && rt.conflicts.has(`${r},${c}`)) rt.mistakes += 1;
        renderPlayingGame(container, ctx);
      };
      container.querySelectorAll('[data-sdk-cell]').forEach((el) => {
        el.onclick = () => {
          const [r, c] = el.dataset.sdkCell.split(',').map(Number);
          rt.selected = [r, c];
          renderPlayingGame(container, ctx);
        };
      });
      container.querySelectorAll('[data-sdk-num]').forEach((b) => {
        b.onclick = () => placeNum(Number(b.dataset.sdkNum));
      });
      document.getElementById('btn-sdk-hint').onclick = () => {
        for (let r = 0; r < size; r += 1) {
          for (let c = 0; c < size; c += 1) {
            if (a.challenge.puzzle[r][c] === 0 && rt.board[r][c] === 0) {
              rt.board[r][c] = rt.solvedRef[r][c];
              rt.hintsUsed += 1;
              recomputeConflicts();
              renderPlayingGame(container, ctx);
              return;
            }
          }
        }
      };
      document.getElementById('btn-sdk-new').onclick = () => launchServerSession(container, ctx).catch((e) => ctx.uiAlert({ title: 'Error', message: e.message }));
      document.getElementById('btn-sdk-submit').onclick = () => finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
    } else if (gid === 'memory') {
      const deck = a.challenge.deck;
      container.querySelectorAll('[data-mem-idx]').forEach((card) => {
        card.onclick = () => {
          if (rt.lock) return;
          const idx = Number(card.dataset.memIdx);
          const sym = deck[idx];
          if (rt.matched.has(sym) || rt.flipped.includes(idx)) return;
          rt.flipped.push(idx);
          if (rt.flipped.length === 2) {
            rt.moves += 1;
            const [i1, i2] = rt.flipped;
            if (deck[i1] === deck[i2]) {
              rt.matched.add(deck[i1]);
              rt.flipped = [];
              renderPlayingGame(container, ctx);
              if (rt.matched.size === a.challenge.pairCount) {
                setTimeout(() => finishAndSubmitGame(container, ctx, buildSubmitPayload(a)), 300);
              }
            } else {
              rt.lock = true;
              renderPlayingGame(container, ctx);
              setTimeout(() => {
                rt.flipped = [];
                rt.lock = false;
                if (arenaState.active && arenaState.active.game.id === 'memory') renderPlayingGame(container, ctx);
              }, 620);
            }
          } else {
            renderPlayingGame(container, ctx);
          }
        };
      });
      document.getElementById('btn-mem-restart').onclick = () => launchServerSession(container, ctx);
    } else if (gid === '2048') {
      if (a.keyHandler) window.removeEventListener('keydown', a.keyHandler);
      a.keyHandler = (e) => {
        if (!arenaState.active || arenaState.active.game.id !== '2048' || arenaState.active.screen !== 'playing') return;
        const map = { ArrowUp: 'UP', w: 'UP', ArrowDown: 'DOWN', s: 'DOWN', ArrowLeft: 'LEFT', a: 'LEFT', ArrowRight: 'RIGHT', d: 'RIGHT' };
        const dir = map[e.key] || map[e.key.toLowerCase()];
        if (dir) { e.preventDefault(); move2048(dir, container, ctx); }
      };
      window.addEventListener('keydown', a.keyHandler);
      container.querySelectorAll('[data-2048-dir]').forEach((b) => {
        b.onclick = () => move2048(b.dataset['2048Dir'], container, ctx);
      });
      const swipeArea = document.getElementById('g2048-swipe-area');
      let sx = 0; let sy = 0;
      swipeArea.ontouchstart = (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
      swipeArea.ontouchend = (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        move2048(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : (dy > 0 ? 'DOWN' : 'UP'), container, ctx);
      };
      document.getElementById('btn-2048-restart').onclick = () => launchServerSession(container, ctx);
      document.getElementById('btn-2048-save').onclick = () => finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
    } else if (gid === 'reaction') {
      const handleReactTap = () => {
        const i = rt.trialIndex;
        if (!rt.showing || i < 0 || rt.rounds[i]?.clicked) return;
        const rx = Math.round(performance.now() - rt.shownAtMs);
        rt.rounds[i] = { clicked: true, reactionMs: rx };
        rt.lastReactionMs = rx;
        clearTimeout(a.trialTimeoutId);
        scheduleNextReactionTrial(container, ctx);
      };
      document.getElementById('reaction-tap-pad').onclick = handleReactTap;
      if (a.keyHandler) window.removeEventListener('keydown', a.keyHandler);
      a.keyHandler = (e) => {
        if (e.code === 'Space' && arenaState.active?.game.id === 'reaction' && arenaState.active.screen === 'playing') {
          e.preventDefault();
          handleReactTap();
        }
      };
      window.addEventListener('keydown', a.keyHandler);
    } else if (gid === 'sequence' || gid === 'math') {
      container.querySelectorAll('[data-mcq-pick]').forEach((b) => {
        b.onclick = () => {
          rt.answers[rt.index] = b.dataset.mcqPick;
          if (rt.index < a.challenge.items.length - 1) {
            rt.index += 1;
            renderPlayingGame(container, ctx);
          } else {
            finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
          }
        };
      });
    } else if (gid === 'oddoneout') {
      container.querySelectorAll('[data-odd-pick]').forEach((b) => {
        b.onclick = () => {
          rt.answers[rt.index] = b.dataset.oddPick;
          if (rt.index < a.challenge.items.length - 1) {
            rt.index += 1;
            renderPlayingGame(container, ctx);
          } else {
            finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
          }
        };
      });
    } else if (gid === 'pattern') {
      container.querySelectorAll('[data-pat-pick]').forEach((b) => {
        b.onclick = () => {
          rt.answers[rt.index] = b.dataset.patPick;
          if (rt.index < a.challenge.items.length - 1) {
            rt.index += 1;
            renderPlayingGame(container, ctx);
          } else {
            finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
          }
        };
      });
    } else if (gid === 'scramble') {
      const inp = document.getElementById('scr-input');
      if (inp) inp.focus();
      const advance = () => {
        rt.answers[rt.index] = (inp ? inp.value : '').trim().toUpperCase();
        if (rt.index < a.challenge.items.length - 1) {
          rt.index += 1;
          renderPlayingGame(container, ctx);
        } else {
          finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
        }
      };
      document.getElementById('btn-scr-next').onclick = advance;
      if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); advance(); } };
      document.getElementById('btn-scr-reshuffle').onclick = () => {
        const cur = (rt.customOrder?.[rt.index] || a.challenge.items[rt.index].scrambled).split('');
        for (let k = cur.length - 1; k > 0; k -= 1) {
          const j = Math.floor(Math.random() * (k + 1));
          [cur[k], cur[j]] = [cur[j], cur[k]];
        }
        rt.customOrder = rt.customOrder || {};
        rt.customOrder[rt.index] = cur.join('');
        renderPlayingGame(container, ctx);
      };
    } else if (gid === 'riddles') {
      container.querySelectorAll('[data-rid-pick]').forEach((b) => {
        b.onclick = async () => {
          const ans = b.dataset.ridPick;
          rt.answers[rt.index] = ans;
          try {
            rt.riddleFeedback = await ctx.api(`/api/arena/session/${a.session.id}/check-item`, {
              method: 'POST',
              body: { index: rt.index, answer: ans }
            });
            renderPlayingGame(container, ctx);
          } catch (err) {
            ctx.uiAlert({ title: 'Error', message: err.message });
          }
        };
      });
      const ridNext = document.getElementById('btn-rid-next');
      if (ridNext) {
        ridNext.onclick = () => {
          rt.riddleFeedback = null;
          if (rt.index < a.challenge.items.length - 1) {
            rt.index += 1;
            renderPlayingGame(container, ctx);
          } else {
            finishAndSubmitGame(container, ctx, buildSubmitPayload(a));
          }
        };
      }
    }
  }

  // ---------------- ADMIN ARENA ANALYTICS VIEW ----------------
  async function loadAdminArena(ctx) {
    arenaState.adminAnalytics = await ctx.api('/api/admin/arena/overview');
  }

  function renderAdminArena(container, ctx) {
    const data = arenaState.adminAnalytics;
    if (!data) {
      container.innerHTML = `<div class="panel-loader"><div class="boot-spinner" aria-hidden="true"></div><div>Loading Mind Arena Analytics...</div></div>`;
      loadAdminArena(ctx).then(() => {
        if (arenaState.adminAnalytics) renderAdminArena(container, ctx);
      }).catch((err) => ctx.uiAlert({ title: 'Analytics Error', message: err.message }));
      return;
    }

    const { summary, gameStats = [], leaderboard = [], recentPlays = [] } = data;
    container.innerHTML = `
      <div class="arena-stage">
        <div class="arena-hero">
          <div>
            <div class="arena-kicker">ADMINISTRATOR ANALYTICS</div>
            <h2>Mind Arena Engagement &amp; Brain Metrics</h2>
            <p>Monitor student brain-training participation, completion rates, per-game popularity, and campus XP leaderboards.</p>
          </div>
          <button type="button" class="arena-btn-ghost" id="btn-adm-arena-ref">Refresh Live Stats</button>
        </div>

        <div class="arena-kpi-grid">
          <div class="arena-stat-card">
            <span class="arena-stat-label">Engaged Students</span>
            <span class="arena-stat-val tabular-nums">${summary.activePlayers} / ${summary.totalStudents}</span>
            <span class="arena-stat-sub">${summary.engagementRate}% student participation</span>
          </div>
          <div class="arena-stat-card">
            <span class="arena-stat-label">Total Game Sessions</span>
            <span class="arena-stat-val tabular-nums">${summary.totalPlays}</span>
            <span class="arena-stat-sub">${summary.completedPlays} completed</span>
          </div>
          <div class="arena-stat-card">
            <span class="arena-stat-label">Average Score</span>
            <span class="arena-stat-val tabular-nums">${summary.averageScore}</span>
            <span class="arena-stat-sub">Peak score: ${summary.topScore}</span>
          </div>
          <div class="arena-stat-card">
            <span class="arena-stat-label">Total XP Awarded</span>
            <span class="arena-stat-val tabular-nums">${summary.totalXpAwarded}</span>
            <span class="arena-stat-sub">Verified server-side XP</span>
          </div>
        </div>

        <div class="charts-grid-equal">
          <div class="arena-card">
            <h3 class="arena-card-title" style="margin-bottom:10px;">Per-Game Statistics (10 Mini-Games)</h3>
            <div class="table-wrap arena-table-dark">
              <table>
                <thead><tr><th>Game</th><th>Category</th><th>Plays</th><th>Players</th><th>Avg Score</th><th>Best</th></tr></thead>
                <tbody>
                  ${gameStats.map((g) => `
                    <tr>
                      <td><strong>${esc(g.name)}</strong></td>
                      <td>${esc(g.category)}</td>
                      <td>${g.plays}</td>
                      <td>${g.uniquePlayers}</td>
                      <td>${g.averageScore}</td>
                      <td><strong>${g.maxScore}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="arena-card">
            <h3 class="arena-card-title" style="margin-bottom:10px;">Student Leaderboard</h3>
            <div class="table-wrap arena-table-dark">
              <table>
                <thead><tr><th>Rank</th><th>Student</th><th>USN</th><th>Total XP</th><th>Plays</th><th>Best</th></tr></thead>
                <tbody>
                  ${leaderboard.length === 0 ? '<tr><td colspan="6">No student game records yet.</td></tr>' : leaderboard.map((row) => `
                    <tr>
                      <td><strong>#${row.rank}</strong></td>
                      <td><strong>${esc(row.fullName)}</strong></td>
                      <td>${esc(row.usn || '—')}</td>
                      <td><strong>${row.totalXp}</strong></td>
                      <td>${row.gamesPlayed}</td>
                      <td>${row.highestScore}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="arena-card">
          <h3 class="arena-card-title" style="margin-bottom:10px;">Recent Student Mind Arena Activity</h3>
          <div class="table-wrap arena-table-dark">
            <table>
              <thead><tr><th>Student</th><th>USN</th><th>Game</th><th>Difficulty</th><th>Score</th><th>XP</th><th>Status</th><th>Time</th></tr></thead>
              <tbody>
                ${recentPlays.length === 0 ? '<tr><td colspan="8">No activity recorded yet.</td></tr>' : recentPlays.map((p) => `
                  <tr>
                    <td><strong>${esc(p.studentName)}</strong></td>
                    <td>${esc(p.usn || '—')}</td>
                    <td>${esc(p.gameName)}</td>
                    <td>${esc(p.difficulty)}</td>
                    <td><strong>${p.score}</strong></td>
                    <td>+${p.xpEarned}</td>
                    <td><span class="badge ${p.completed ? 'badge-success' : 'badge-warning'}">${p.completed ? 'DONE' : 'PARTIAL'}</span></td>
                    <td>${fmtSec(p.timeTakenSeconds)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    document.getElementById('btn-adm-arena-ref').onclick = async () => {
      await loadAdminArena(ctx);
      renderAdminArena(container, ctx);
    };
  }

  function resetArenaCache() {
    clearArenaTimers();
    arenaState.studentDashboard = null;
    arenaState.adminAnalytics = null;
    arenaState.active = null;
    arenaState.selectedCategory = 'ALL';
  }

  global.MindArena = {
    loadStudentArena,
    renderStudentArena,
    loadAdminArena,
    renderAdminArena,
    resetArenaCache
  };
})(window);
