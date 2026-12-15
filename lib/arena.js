const crypto = require('node:crypto');

const ARENA_GAMES = [
  {
    id: 'sudoku',
    name: 'Mini Sudoku',
    category: 'Logic',
    accent: 'electric',
    tagline: '4x4 & 6x6 number grids with hints & mistake detection',
    description: 'Fill every row, column, and sub-box without repeating a digit.'
  },
  {
    id: 'sequence',
    name: 'Number Sequence',
    category: 'Numerical',
    accent: 'purple',
    tagline: 'Decode arithmetic, geometric & progression patterns',
    description: 'Identify the missing number that completes each mathematical series.'
  },
  {
    id: 'memory',
    name: 'Memory Match',
    category: 'Memory',
    accent: 'cyan',
    tagline: 'Flip symbol pairs with minimal moves & speed',
    description: 'Memorize symbol coordinates and clear every pair in record moves.'
  },
  {
    id: 'oddoneout',
    name: 'Odd One Out',
    category: 'Visual & Logic',
    accent: 'amber',
    tagline: 'Spot the outlier among shapes, numbers & terms',
    description: 'Compare 4–5 candidates per round and isolate the item breaking the rule.'
  },
  {
    id: 'pattern',
    name: 'Pattern Recognition',
    category: 'Visual',
    accent: 'electric',
    tagline: 'Predict the next geometric transformation',
    description: 'Analyze rotations, fills, counts, and symmetries to choose the next tile.'
  },
  {
    id: 'scramble',
    name: 'Word Scramble',
    category: 'Verbal',
    accent: 'purple',
    tagline: 'Unscramble CS, math & logic vocabulary against the clock',
    description: 'Reorder jumbled letters before the countdown hits zero.'
  },
  {
    id: 'riddles',
    name: 'Logical Riddles',
    category: 'Deduction',
    accent: 'cyan',
    tagline: 'Deductive reasoning puzzles with explanations',
    description: 'Solve classic logic & lateral-thinking puzzles and inspect the reasoning.'
  },
  {
    id: 'math',
    name: 'Math Challenge',
    category: 'Numerical',
    accent: 'amber',
    tagline: 'Escalating mental arithmetic & equation sprints',
    description: 'Solve fast-paced math rounds where accuracy and speed drive your multiplier.'
  },
  {
    id: '2048',
    name: '2048 Arena',
    category: 'Strategy',
    accent: 'purple',
    tagline: 'Merge powers of 2 via keyboard, swipe, or D-pad',
    description: 'Slide and merge matching tiles strategically without locking the grid.'
  },
  {
    id: 'reaction',
    name: 'Reaction Challenge',
    category: 'Concentration',
    accent: 'electric',
    tagline: 'Tap only when the target glyph flashes',
    description: 'Test selective attention and measure millisecond reflex accuracy.'
  }
];

const ARENA_GAME_MAP = new Map(ARENA_GAMES.map((g) => [g.id, g]));

const ARENA_BADGES = [
  { id: 'first_spark', name: 'First Spark', desc: 'Complete your first Mind Arena game.' },
  { id: 'sudoku_solver', name: 'Grid Master', desc: 'Solve a Mini Sudoku board completely.' },
  { id: 'speed_demon', name: 'Lightning Reflex', desc: 'Average under 400ms in Reaction Challenge.' },
  { id: 'streak_3', name: '3-Day Momentum', desc: 'Maintain a 3-day Mind Arena training streak.' },
  { id: 'sharp_mind', name: 'Precision Genius', desc: 'Finish a puzzle challenge with 100% accuracy.' },
  { id: 'tile_512', name: 'Power of Two', desc: 'Reach a 512 or higher tile in 2048 Arena.' },
  { id: 'all_rounder', name: 'Polymath Explorer', desc: 'Complete at least 5 different Mind Arena games.' },
  { id: 'xp_1000', name: 'Grandmaster Mind', desc: 'Accumulate 1,000+ Total Brain XP.' }
];

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
const DIFF_MULT = { EASY: 1.0, MEDIUM: 1.35, HARD: 1.75 };

function hashSeedToInt(seedStr) {
  const h = crypto.createHash('sha256').update(String(seedStr)).digest();
  return h.readUInt32LE(0);
}

function createRng(seedStr) {
  let state = hashSeedToInt(seedStr) || 1;
  return function rng() {
    state |= 0;
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getDailyChallenge(dateStr = getTodayIsoDate()) {
  const idx = hashSeedToInt(`daily:${dateStr}`) % ARENA_GAMES.length;
  const game = ARENA_GAMES[idx];
  const diffs = ['EASY', 'MEDIUM', 'HARD'];
  const difficulty = diffs[Math.floor(hashSeedToInt(`diff:${dateStr}`) % diffs.length)];
  return {
    date: dateStr,
    gameId: game.id,
    gameName: game.name,
    category: game.category,
    difficulty,
    bonusXp: 50,
    title: `Today's Challenge: ${game.name} (${difficulty})`
  };
}

// ---------------- SUDOKU GENERATOR (4x4 & 6x6) ----------------
function generateSudokuPuzzle(seed, gridSize, difficulty) {
  const size = gridSize === 6 ? 6 : 4;
  const boxRows = 2;
  const boxCols = size === 6 ? 3 : 2;
  const rng = createRng(`${seed}:sudoku:${size}:${difficulty}`);

  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const digits = Array.from({ length: size }, (_, i) => i + 1);

  function isSafe(r, c, num) {
    for (let i = 0; i < size; i += 1) {
      if (grid[r][i] === num || grid[i][c] === num) return false;
    }
    const br = Math.floor(r / boxRows) * boxRows;
    const bc = Math.floor(c / boxCols) * boxCols;
    for (let dr = 0; dr < boxRows; dr += 1) {
      for (let dc = 0; dc < boxCols; dc += 1) {
        if (grid[br + dr][bc + dc] === num) return false;
      }
    }
    return true;
  }

  function solve(pos) {
    if (pos === size * size) return true;
    const r = Math.floor(pos / size);
    const c = pos % size;
    const choices = shuffleWithRng(digits, rng);
    for (const num of choices) {
      if (isSafe(r, c, num)) {
        grid[r][c] = num;
        if (solve(pos + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }

  solve(0);
  const solution = grid.map((row) => [...row]);

  const totalCells = size * size;
  const removeTarget = size === 4
    ? (difficulty === 'EASY' ? 6 : difficulty === 'MEDIUM' ? 8 : 10)
    : (difficulty === 'EASY' ? 14 : difficulty === 'MEDIUM' ? 19 : 23);

  const puzzle = solution.map((row) => [...row]);
  const coords = shuffleWithRng(
    Array.from({ length: totalCells }, (_, idx) => [Math.floor(idx / size), idx % size]),
    rng
  );

  // Verify unique solvability when removing clues so every puzzle has one clean solution
  function countSolutions(board, limit = 2) {
    let empty = -1;
    for (let i = 0; i < totalCells; i += 1) {
      if (board[Math.floor(i / size)][i % size] === 0) {
        empty = i;
        break;
      }
    }
    if (empty === -1) return 1;
    const er = Math.floor(empty / size);
    const ec = empty % size;
    let found = 0;
    for (let num = 1; num <= size; num += 1) {
      let ok = true;
      for (let k = 0; k < size; k += 1) {
        if (board[er][k] === num || board[k][ec] === num) { ok = false; break; }
      }
      if (ok) {
        const br = Math.floor(er / boxRows) * boxRows;
        const bc = Math.floor(ec / boxCols) * boxCols;
        for (let dr = 0; dr < boxRows && ok; dr += 1) {
          for (let dc = 0; dc < boxCols; dc += 1) {
            if (board[br + dr][bc + dc] === num) { ok = false; break; }
          }
        }
      }
      if (ok) {
        board[er][ec] = num;
        found += countSolutions(board, limit - found);
        board[er][ec] = 0;
        if (found >= limit) return found;
      }
    }
    return found;
  }

  let removed = 0;
  for (const [r, c] of coords) {
    if (removed >= removeTarget) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;
    const copy = puzzle.map((row) => [...row]);
    if (countSolutions(copy, 2) === 1) {
      removed += 1;
    } else {
      puzzle[r][c] = backup;
    }
  }

  return {
    gridSize: size,
    boxRows,
    boxCols,
    puzzle,
    solution,
    blankCount: removed
  };
}

function isValidCompletedSudoku(board, puzzle) {
  const size = Array.isArray(puzzle) ? puzzle.length : 0;
  if (size !== 4 && size !== 6) return { valid: false, correctCells: 0, totalEditable: 0 };
  if (!Array.isArray(board) || board.length !== size) return { valid: false, correctCells: 0, totalEditable: 0 };
  const boxRows = 2;
  const boxCols = size === 6 ? 3 : 2;
  let totalEditable = 0;

  for (let r = 0; r < size; r += 1) {
    if (!Array.isArray(board[r]) || board[r].length !== size) {
      return { valid: false, correctCells: 0, totalEditable: 0 };
    }
    for (let c = 0; c < size; c += 1) {
      const clue = puzzle[r][c];
      const val = Number(board[r][c]);
      if (clue > 0) {
        if (val !== clue) return { valid: false, correctCells: 0, totalEditable: 0 };
      } else {
        totalEditable += 1;
      }
      if (!Number.isInteger(val) || val < 1 || val > size) {
        return { valid: false, correctCells: 0, totalEditable };
      }
    }
  }

  // Row and col uniqueness
  for (let i = 0; i < size; i += 1) {
    const rSet = new Set();
    const cSet = new Set();
    for (let j = 0; j < size; j += 1) {
      rSet.add(Number(board[i][j]));
      cSet.add(Number(board[j][i]));
    }
    if (rSet.size !== size || cSet.size !== size) {
      return { valid: false, correctCells: 0, totalEditable };
    }
  }

  // Sub-box uniqueness
  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const bSet = new Set();
      for (let dr = 0; dr < boxRows; dr += 1) {
        for (let dc = 0; dc < boxCols; dc += 1) {
          bSet.add(Number(board[br + dr][bc + dc]));
        }
      }
      if (bSet.size !== size) return { valid: false, correctCells: 0, totalEditable };
    }
  }

  return { valid: true, correctCells: totalEditable, totalEditable };
}

// ---------------- NUMBER SEQUENCE GENERATOR ----------------
function generateSequenceSet(seed, difficulty) {
  const rng = createRng(`${seed}:sequence:${difficulty}`);
  const count = difficulty === 'EASY' ? 6 : difficulty === 'MEDIUM' ? 8 : 10;
  const items = [];

  for (let i = 0; i < count; i += 1) {
    const patternType = randInt(rng, 0, difficulty === 'EASY' ? 2 : 4);
    let terms = [];
    let rule = '';

    if (patternType === 0) {
      // Constant difference
      const start = randInt(rng, 2, 20);
      const diff = randInt(rng, difficulty === 'EASY' ? 2 : 4, difficulty === 'HARD' ? 19 : 12);
      terms = Array.from({ length: 5 }, (_, k) => start + k * diff);
      rule = `Add ${diff} to each term.`;
    } else if (patternType === 1) {
      // Increasing difference (+d, +2d, +3d...) or (+1, +2, +3...)
      const start = randInt(rng, 1, 12);
      const stepBase = randInt(rng, 1, difficulty === 'EASY' ? 3 : 6);
      terms = [start];
      for (let k = 1; k <= 4; k += 1) {
        terms.push(terms[k - 1] + k * stepBase);
      }
      rule = `Increase step by +${stepBase} each time.`;
    } else if (patternType === 2) {
      // Geometric multiplier
      const start = randInt(rng, 1, 4);
      const mult = randInt(rng, 2, 3);
      terms = [start];
      for (let k = 1; k <= 4; k += 1) terms.push(terms[k - 1] * mult);
      rule = `Multiply each term by ${mult}.`;
    } else if (patternType === 3) {
      // Squares + offset
      const offset = randInt(rng, 0, 5);
      const base = randInt(rng, 1, 4);
      terms = Array.from({ length: 5 }, (_, k) => (base + k) * (base + k) + offset);
      rule = offset === 0 ? 'Consecutive perfect squares.' : `n^2 + ${offset} pattern.`;
    } else {
      // Recursive sum (Fibonacci-like)
      const a = randInt(rng, 1, 5);
      const b = randInt(rng, 2, 7);
      terms = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
      rule = 'Each term equals the sum of the two preceding terms.';
    }

    const answer = terms[4];
    const display = [...terms.slice(0, 4), '?'];
    const distractorSet = new Set([answer]);
    const offsets = shuffleWithRng([-6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, 10], rng);
    for (const off of offsets) {
      if (distractorSet.size >= 4) break;
      const cand = answer + off;
      if (cand > 0) distractorSet.add(cand);
    }
    while (distractorSet.size < 4) {
      distractorSet.add(answer + distractorSet.size * 3);
    }

    items.push({
      index: i,
      sequence: display,
      options: shuffleWithRng([...distractorSet].map(String), rng),
      answer: String(answer),
      explanation: rule
    });
  }
  return items;
}

// ---------------- ODD ONE OUT GENERATOR ----------------
const WORD_GROUPS = [
  { group: ['Java', 'Python', 'C++', 'Kotlin'], odd: ['PostgreSQL', 'HTML'] },
  { group: ['Circle', 'Triangle', 'Square', 'Hexagon'], odd: ['Sphere', 'Cube'] },
  { group: ['Array', 'Stack', 'Queue', 'Tree'], odd: ['Compiler', 'Router'] },
  { group: ['Mercury', 'Venus', 'Mars', 'Jupiter'], odd: ['Pluto', 'Moon'] },
  { group: ['Kilobyte', 'Megabyte', 'Gigabyte', 'Terabyte'], odd: ['Hertz', 'Watt'] },
  { group: ['Select', 'Insert', 'Update', 'Delete'], odd: ['Loop', 'Thread'] },
  { group: ['Monitor', 'Keyboard', 'Mouse', 'Printer'], odd: ['Algorithm', 'Database'] },
  { group: ['CPU', 'RAM', 'GPU', 'SSD'], odd: ['Browser', 'Firewall'] }
];

function generateOddOneOutSet(seed, difficulty) {
  const rng = createRng(`${seed}:oddoneout:${difficulty}`);
  const count = difficulty === 'EASY' ? 6 : difficulty === 'MEDIUM' ? 8 : 10;
  const shapes = ['circle', 'square', 'triangle', 'diamond', 'hexagon'];
  const colors = ['#38BDF8', '#A855F7', '#34D399', '#FBBF24'];
  const items = [];
  const shuffledWords = shuffleWithRng(WORD_GROUPS, rng);

  for (let i = 0; i < count; i += 1) {
    const mode = i % 3;
    if (mode === 0) {
      // Visual SVG shapes: 3-4 matching shape/fill vs 1 different
      const n = difficulty === 'EASY' ? 4 : 5;
      const baseShape = shapes[randInt(rng, 0, shapes.length - 1)];
      let oddShape = shapes[randInt(rng, 0, shapes.length - 1)];
      while (oddShape === baseShape) oddShape = shapes[randInt(rng, 0, shapes.length - 1)];
      const baseColor = colors[randInt(rng, 0, colors.length - 1)];
      const oddPos = randInt(rng, 0, n - 1);
      const useColorDiff = difficulty === 'MEDIUM' && rng() > 0.5;
      let oddColor = colors[randInt(rng, 0, colors.length - 1)];
      while (oddColor === baseColor) oddColor = colors[randInt(rng, 0, colors.length - 1)];

      const choices = Array.from({ length: n }, (_, k) => {
        const isOdd = k === oddPos;
        return {
          kind: 'shape',
          shape: isOdd && !useColorDiff ? oddShape : baseShape,
          color: isOdd && useColorDiff ? oddColor : baseColor,
          filled: !(isOdd && difficulty === 'HARD'),
          label: `Tile ${k + 1}`
        };
      });
      items.push({
        index: i,
        prompt: 'Which visual tile breaks the pattern?',
        choices,
        answer: String(oddPos),
        explanation: useColorDiff ? 'It differs in color from all other matching shapes.' : 'Its geometry/fill rule differs from the others.'
      });
    } else if (mode === 1) {
      // Number rule: even vs odd OR primes vs composite OR perfect squares
      const n = difficulty === 'EASY' ? 4 : 5;
      const oddPos = randInt(rng, 0, n - 1);
      let nums;
      let rule;
      if (difficulty === 'EASY') {
        const base = shuffleWithRng([4, 6, 8, 12, 14, 18, 22], rng).slice(0, n - 1);
        const odd = [7, 11, 15, 19, 23][randInt(rng, 0, 4)];
        nums = [...base];
        nums.splice(oddPos, 0, odd);
        rule = `${odd} is the only odd number.`;
      } else if (difficulty === 'MEDIUM') {
        const squares = shuffleWithRng([4, 9, 16, 25, 36, 49, 64], rng).slice(0, n - 1);
        const nonSq = [12, 18, 20, 27, 35][randInt(rng, 0, 4)];
        nums = [...squares];
        nums.splice(oddPos, 0, nonSq);
        rule = `${nonSq} is not a perfect square.`;
      } else {
        const primes = shuffleWithRng([11, 13, 17, 19, 23, 29, 31], rng).slice(0, n - 1);
        const comp = [15, 21, 25, 27, 33][randInt(rng, 0, 4)];
        nums = [...primes];
        nums.splice(oddPos, 0, comp);
        rule = `${comp} is a composite number while all others are prime.`;
      }
      items.push({
        index: i,
        prompt: 'Select the number that does NOT belong to the group:',
        choices: nums.map((v) => ({ kind: 'text', text: String(v) })),
        answer: String(oddPos),
        explanation: rule
      });
    } else {
      const wg = shuffledWords[i % shuffledWords.length];
      const oddWord = wg.odd[randInt(rng, 0, wg.odd.length - 1)];
      const combined = shuffleWithRng([...wg.group.slice(0, difficulty === 'EASY' ? 3 : 4), oddWord], rng);
      const oddPos = combined.indexOf(oddWord);
      items.push({
        index: i,
        prompt: 'Which term does not belong in this category?',
        choices: combined.map((w) => ({ kind: 'text', text: w })),
        answer: String(oddPos),
        explanation: `'${oddWord}' belongs to a different category from ${wg.group.slice(0, 3).join(', ')}.`
      });
    }
  }
  return items;
}

// ---------------- VISUAL PATTERN RECOGNITION GENERATOR ----------------
function generatePatternSet(seed, difficulty) {
  const rng = createRng(`${seed}:pattern:${difficulty}`);
  const count = difficulty === 'EASY' ? 6 : difficulty === 'MEDIUM' ? 8 : 10;
  const shapes = ['triangle', 'square', 'diamond', 'arrow'];
  const colors = ['#38BDF8', '#A855F7', '#34D399', '#FBBF24'];
  const items = [];

  for (let i = 0; i < count; i += 1) {
    const type = i % 3;
    const color = colors[randInt(rng, 0, colors.length - 1)];
    if (type === 0) {
      // Rotation cycle (45 or 90 degrees per step)
      const stepDeg = difficulty === 'EASY' ? 90 : 45;
      const startDeg = randInt(rng, 0, 3) * 45;
      const shape = shapes[randInt(rng, 0, shapes.length - 1)];
      const seq = [0, 1, 2, 3].map((k) => ({
        shape,
        color,
        rot: (startDeg + k * stepDeg) % 360,
        dots: 0
      }));
      const ans = { shape, color, rot: (startDeg + 4 * stepDeg) % 360, dots: 0 };
      const distractors = [90, 180, 270].map((d) => ({
        shape,
        color,
        rot: (ans.rot + d) % 360,
        dots: 0
      }));
      const options = shuffleWithRng([ans, ...distractors], rng);
      const answerIdx = options.indexOf(ans);
      items.push({
        index: i,
        sequence: seq,
        options,
        answer: String(answerIdx),
        explanation: `Rotates clockwise by ${stepDeg} degrees on each step.`
      });
    } else if (type === 1) {
      // Progressive dot growth + alternating color
      const c2 = colors[(colors.indexOf(color) + 1) % colors.length];
      const seq = [0, 1, 2, 3].map((k) => ({
        shape: 'dots',
        color: k % 2 === 0 ? color : c2,
        rot: 0,
        dots: k + 1
      }));
      const ans = { shape: 'dots', color, rot: 0, dots: 5 };
      const options = shuffleWithRng([
        ans,
        { shape: 'dots', color: c2, rot: 0, dots: 5 },
        { shape: 'dots', color, rot: 0, dots: 4 },
        { shape: 'dots', color: c2, rot: 0, dots: 6 }
      ], rng);
      items.push({
        index: i,
        sequence: seq,
        options,
        answer: String(options.indexOf(ans)),
        explanation: 'Dot count increases by +1 each step while colors alternate.'
      });
    } else {
      // Shape cycle A -> B -> C -> A -> B
      const trio = shuffleWithRng(shapes.slice(0, 3), rng);
      const seq = [0, 1, 2, 3].map((k) => ({
        shape: trio[k % 3],
        color: colors[k % 2 === 0 ? 0 : 1],
        rot: 0,
        dots: 0
      }));
      const ans = { shape: trio[4 % 3], color: colors[0], rot: 0, dots: 0 };
      const options = shuffleWithRng([
        ans,
        { shape: trio[0], color: colors[1], rot: 0, dots: 0 },
        { shape: trio[2], color: colors[0], rot: 0, dots: 0 },
        { shape: 'circle', color: colors[0], rot: 0, dots: 0 }
      ], rng);
      items.push({
        index: i,
        sequence: seq,
        options,
        answer: String(options.indexOf(ans)),
        explanation: 'Follows a 3-shape repeating cycle with alternating color.'
      });
    }
  }
  return items;
}

// ---------------- WORD SCRAMBLE GENERATOR ----------------
const SCRAMBLE_WORDS = {
  EASY: [
    { word: 'ARRAY', hint: 'Contiguous indexed collection' },
    { word: 'STACK', hint: 'LIFO data structure' },
    { word: 'QUEUE', hint: 'FIFO data structure' },
    { word: 'CLASS', hint: 'OOP blueprint for objects' },
    { word: 'LOGIC', hint: 'Systematic valid reasoning' },
    { word: 'GRAPH', hint: 'Nodes connected by edges' },
    { word: 'INDEX', hint: 'Fast database lookup structure' },
    { word: 'TOKEN', hint: 'Signed authentication credential unit' },
    { word: 'PRIME', hint: 'Number divisible only by 1 and itself' },
    { word: 'CACHE', hint: 'High-speed temporary storage layer' }
  ],
  MEDIUM: [
    { word: 'BINARY', hint: 'Base-2 numeral system' },
    { word: 'THREAD', hint: 'Lightweight unit of execution' },
    { word: 'VECTOR', hint: 'Dynamic resizable array / direction quantity' },
    { word: 'MATRIX', hint: 'Rectangular grid of numbers' },
    { word: 'SYNTAX', hint: 'Grammatical rules of a language' },
    { word: 'CIPHER', hint: 'Algorithm for encryption' },
    { word: 'MODULE', hint: 'Self-contained software unit' },
    { word: 'SCHEMA', hint: 'Blueprint structure of a database' },
    { word: 'OBJECT', hint: 'Runtime instance of a class' },
    { word: 'LAMBDA', hint: 'Anonymous inline function' }
  ],
  HARD: [
    { word: 'COMPILER', hint: 'Translates source code to machine bytecode' },
    { word: 'RECURSION', hint: 'Function calling itself with a base case' },
    { word: 'DATABASE', hint: 'Organized persistent collection of structured data' },
    { word: 'HASHMAP', hint: 'Key-value structure with O(1) average lookup' },
    { word: 'PROTOCOL', hint: 'Formal rules governing network communication' },
    { word: 'DEADLOCK', hint: 'Circular wait blocking concurrent threads' },
    { word: 'INTERFACE', hint: 'Abstract contract of method signatures in Java' },
    { word: 'INHERITANCE', hint: 'Subclass reusing superclass members' },
    { word: 'ALGORITHM', hint: 'Finite step-by-step problem-solving procedure' },
    { word: 'ABSTRACT', hint: 'Hiding implementation details behind clean interfaces' }
  ]
};

function scrambleWord(word, rng) {
  const letters = word.split('');
  let out = word;
  for (let tries = 0; tries < 10 && out === word; tries += 1) {
    out = shuffleWithRng(letters, rng).join('');
  }
  if (out === word && letters.length > 1) {
    out = letters.slice(1).join('') + letters[0];
  }
  return out;
}

function generateWordScrambleSet(seed, difficulty) {
  const rng = createRng(`${seed}:scramble:${difficulty}`);
  const count = difficulty === 'EASY' ? 5 : difficulty === 'MEDIUM' ? 6 : 8;
  const pool = shuffleWithRng(SCRAMBLE_WORDS[difficulty] || SCRAMBLE_WORDS.EASY, rng);
  return pool.slice(0, count).map((entry, idx) => ({
    index: idx,
    scrambled: scrambleWord(entry.word, rng),
    length: entry.word.length,
    hint: entry.hint,
    answer: entry.word
  }));
}

// ---------------- LOGICAL RIDDLES GENERATOR ----------------
const RIDDLE_POOL = [
  { diff: 'EASY', q: 'All roses are flowers. Some flowers fade quickly. Must some roses fade quickly?', options: ['Yes, always', 'No, not necessarily', 'All flowers are roses', 'None of them fade'], ans: 'B', exp: 'Because "some flowers" may not overlap with the set of roses at all.' },
  { diff: 'EASY', q: 'If 5 machines take 5 minutes to make 5 widgets, how long would 100 machines take to make 100 widgets?', options: ['100 minutes', '20 minutes', '5 minutes', '1 minute'], ans: 'C', exp: 'Each machine makes 1 widget in 5 minutes, so 100 machines working in parallel take 5 minutes.' },
  { diff: 'EASY', q: 'Today is Tuesday. What day will it be 100 days from now?', options: ['Wednesday', 'Thursday', 'Friday', 'Saturday'], ans: 'B', exp: '100 mod 7 = 2. Two days after Tuesday is Thursday.' },
  { diff: 'EASY', q: 'A bat and ball cost $1.10 total. The bat costs $1.00 more than the ball. What does the ball cost?', options: ['$0.10', '$0.05', '$0.15', '$0.01'], ans: 'B', exp: 'Let ball = x. Then x + (x + 1.00) = 1.10 → 2x = 0.10 → x = $0.05.' },
  { diff: 'EASY', q: 'Which month has 28 days?', options: ['Only February', 'Only Leap Year February', 'All 12 months', 'April'], ans: 'C', exp: 'Every single month in the calendar contains at least 28 days.' },
  { diff: 'EASY', q: 'In a race, you overtake the person currently in 2nd place. What place are you in now?', options: ['1st place', '2nd place', '3rd place', 'Tie for 1st'], ans: 'B', exp: 'Passing the 2nd runner puts you into their 2nd-place position; 1st place is still ahead.' },
  { diff: 'MEDIUM', q: 'Pointing to a photograph, Alex said, "I have no brothers or sisters, yet that person’s father is my father’s son." Who is in the photo?', options: ['Alex', 'Alex’s father', 'Alex’s child', 'Alex’s cousin'], ans: 'C', exp: '"My father’s son" with no siblings means Alex himself. So the photo person’s father is Alex.' },
  { diff: 'MEDIUM', q: 'Three light switches outside a closed room control three bulbs inside. You may enter once. How do you identify all three?', options: ['Impossible in 1 entry', 'Turn 1 on 10 min then off, 2 on, leave 3 off; check heat & light', 'Toggle all fast', 'Wait 1 hour'], ans: 'B', exp: 'Heat distinguishes the off-but-warm bulb (#1) from the cool-off bulb (#3), while light identifies #2.' },
  { diff: 'MEDIUM', q: 'A clock shows 3:15. What is the exact acute angle between the hour and minute hands?', options: ['0 degrees', '7.5 degrees', '15 degrees', '22.5 degrees'], ans: 'B', exp: 'At 3:15 the minute hand is at 90°, while the hour hand moved a quarter of 30° past 90° to 97.5°.' },
  { diff: 'MEDIUM', q: 'If all Bloops are Razzies and no Razzies are Lazzies, which statement is guaranteed true?', options: ['Some Lazzies are Bloops', 'No Bloops are Lazzies', 'All Razzies are Bloops', 'Lazzies are Bloops'], ans: 'B', exp: 'Because Bloops sit inside Razzies and Razzies are disjoint from Lazzies, zero Bloops can be Lazzies.' },
  { diff: 'MEDIUM', q: 'What is the minimum number of socks you must draw blindly from 10 black and 10 white socks to guarantee a matching pair?', options: ['2', '3', '11', '12'], ans: 'B', exp: 'By the Pigeonhole Principle across 2 colors, drawing 3 socks guarantees at least 2 share one color.' },
  { diff: 'MEDIUM', q: 'Alice finishes before Bob, and Charlie finishes after Bob. David finishes before Alice. Who finished last?', options: ['Alice', 'Bob', 'Charlie', 'David'], ans: 'C', exp: 'Order from first to last: David → Alice → Bob → Charlie.' },
  { diff: 'HARD', q: 'A lily pad doubles in size daily and covers a pond in 48 days. On which day did it cover half the pond?', options: ['Day 24', 'Day 46', 'Day 47', 'Day 12'], ans: 'C', exp: 'Because it doubles each day, one day before full coverage (Day 48) it covered exact half (Day 47).' },
  { diff: 'HARD', q: 'You have 8 identical coins, one slightly heavier. Using a balance scale, what is the minimum weighings to find it?', options: ['1', '2', '3', '4'], ans: 'B', exp: 'Weigh 3 vs 3 first (leaving 2 aside). Either side narrows to at most 3 coins, resolved in weighing #2.' },
  { diff: 'HARD', q: 'Two trains 100 km apart head toward each other at 50 km/h each. A fly zooms between them at 80 km/h until they meet. How far does the fly travel?', options: ['50 km', '80 km', '100 km', '160 km'], ans: 'B', exp: 'Closing speed is 100 km/h, so trains meet in 1 hour. In 1 hour at 80 km/h, the fly covers 80 km.' },
  { diff: 'HARD', q: 'A jailer opens 2 doors: one Knight (always tells truth), one Knave (always lies). You ask Knight/Knave: "What would the OTHER guard say is the safe door?" What should you do?', options: ['Trust the answer directly', 'Take the opposite door of what is answered', 'Ask again', 'Flip a coin'], ans: 'B', exp: 'Both Knight-about-Knave and Knave-about-Knight invert the truth once, naming the dangerous door—so pick the opposite.' },
  { diff: 'HARD', q: 'How many 2-bit binary numbers have at least as many 1s as 0s?', options: ['1', '2', '3', '4'], ans: 'C', exp: 'Out of 00, 01, 10, 11, three strings (01, 10, 11) have >= 1 zero or equality.' },
  { diff: 'HARD', q: 'A server handles requests in O(log n) steps. If n grows from 1,024 to 1,048,576, how do steps change?', options: ['1024x slower', 'Doubles (2x steps)', 'Increases by +2', 'Squares'], ans: 'B', exp: 'log2(1024) = 10, while log2(1024^2) = 20—exact 2x steps.' }
];

function generateRiddlesSet(seed, difficulty) {
  const rng = createRng(`${seed}:riddles:${difficulty}`);
  const count = difficulty === 'EASY' ? 4 : difficulty === 'MEDIUM' ? 5 : 6;
  const preferred = RIDDLE_POOL.filter((r) => r.diff === difficulty);
  const others = RIDDLE_POOL.filter((r) => r.diff !== difficulty);
  const combined = [...shuffleWithRng(preferred, rng), ...shuffleWithRng(others, rng)];
  return combined.slice(0, count).map((r, idx) => ({
    index: idx,
    question: r.q,
    options: r.options,
    answer: r.ans,
    explanation: r.exp
  }));
}

// ---------------- MATH CHALLENGE GENERATOR ----------------
function generateMathSet(seed, difficulty) {
  const rng = createRng(`${seed}:math:${difficulty}`);
  const count = difficulty === 'EASY' ? 8 : difficulty === 'MEDIUM' ? 10 : 12;
  const items = [];

  for (let i = 0; i < count; i += 1) {
    const tier = i + (difficulty === 'EASY' ? 0 : difficulty === 'MEDIUM' ? 3 : 6);
    let expr = '';
    let answer = 0;

    if (tier < 4) {
      const a = randInt(rng, 12, 48);
      const b = randInt(rng, 7, 35);
      if (rng() > 0.5) { expr = `${a} + ${b}`; answer = a + b; }
      else { const hi = Math.max(a, b); const lo = Math.min(a, b); expr = `${hi} - ${lo}`; answer = hi - lo; }
    } else if (tier < 8) {
      const a = randInt(rng, 4, 15);
      const b = randInt(rng, 4, 14);
      const c = randInt(rng, 2, 18);
      expr = `(${a} × ${b}) + ${c}`;
      answer = a * b + c;
    } else if (rng() > 0.45) {
      const pct = [10, 15, 20, 25, 30, 50][randInt(rng, 0, 5)];
      const whole = randInt(rng, 4, 24) * 20;
      expr = `${pct}% of ${whole}`;
      answer = Math.round((pct * whole) / 100);
    } else {
      const x = randInt(rng, 3, 18);
      const mult = randInt(rng, 2, 7);
      const add = randInt(rng, 4, 20);
      expr = `Solve for x: ${mult}x + ${add} = ${mult * x + add}`;
      answer = x;
    }

    const opts = new Set([answer]);
    const deltas = shuffleWithRng([-12, -10, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 10, 12], rng);
    for (const d of deltas) {
      if (opts.size >= 4) break;
      if (answer + d >= 0) opts.add(answer + d);
    }
    while (opts.size < 4) opts.add(answer + opts.size + 1);

    items.push({
      index: i,
      expression: expr,
      options: shuffleWithRng([...opts].map(String), rng),
      answer: String(answer)
    });
  }
  return items;
}

// ---------------- REACTION SCHEDULE GENERATOR ----------------
const REACTION_SYMBOLS = ['⚡', '★', '◆', '▲', '●', '✦'];

function generateReactionSchedule(seed, difficulty) {
  const rng = createRng(`${seed}:reaction:${difficulty}`);
  const trialsCount = difficulty === 'EASY' ? 8 : difficulty === 'MEDIUM' ? 10 : 12;
  const target = REACTION_SYMBOLS[randInt(rng, 0, REACTION_SYMBOLS.length - 1)];
  const decoys = REACTION_SYMBOLS.filter((s) => s !== target);
  // Ensure ~60% target hits, rest decoys so student cannot just spam click
  const targetMin = Math.ceil(trialsCount * 0.6);
  const rawFlags = Array.from({ length: trialsCount }, (_, i) => i < targetMin);
  const flags = shuffleWithRng(rawFlags, rng);
  const trials = flags.map((isTarget, idx) => ({
    index: idx,
    symbol: isTarget ? target : decoys[randInt(rng, 0, decoys.length - 1)],
    isTarget,
    delayMs: randInt(rng, difficulty === 'HARD' ? 450 : 650, difficulty === 'EASY' ? 1500 : 1250)
  }));
  return { target, trials };
}

function isValid2048Board(board, claimedScore, movesCount) {
  if (!Array.isArray(board) || board.length !== 4) return false;
  let maxTile = 0;
  let tileSum = 0;
  for (let r = 0; r < 4; r += 1) {
    if (!Array.isArray(board[r]) || board[r].length !== 4) return false;
    for (let c = 0; c < 4; c += 1) {
      const val = Number(board[r][c]);
      if (!Number.isInteger(val) || val < 0 || val > 65536) return false;
      if (val !== 0 && (val & (val - 1)) !== 0) return false;
      if (val > maxTile) maxTile = val;
      tileSum += val;
    }
  }
  // Every move adds at least one 2 or 4 tile; verify sum consistency & score bounds
  if (tileSum < 4 || maxTile < 2) return false;
  if (Number(movesCount) === 0 && maxTile > 4) return false;
  const maxReasonableScore = Math.max(0, tileSum * 16 + movesCount * 64);
  if (Number(claimedScore) > maxReasonableScore) return false;
  return { maxTile, tileSum };
}

// ---------------- SESSION BUILDER & GRADER ----------------
function buildClientChallenge(session) {
  const { game_id: gameId, difficulty, seed } = session;
  if (gameId === 'sudoku') {
    const gridSize = seed.includes(':6:') ? 6 : 4;
    const data = generateSudokuPuzzle(seed, gridSize, difficulty);
    return {
      gridSize: data.gridSize,
      boxRows: data.boxRows,
      boxCols: data.boxCols,
      puzzle: data.puzzle,
      blankCount: data.blankCount
    };
  }
  if (gameId === 'sequence') {
    return { items: generateSequenceSet(seed, difficulty).map(({ answer, explanation, ...rest }) => rest) };
  }
  if (gameId === 'memory') {
    const pairCount = difficulty === 'EASY' ? 6 : difficulty === 'MEDIUM' ? 8 : 10;
    const rng = createRng(`${seed}:memory:${difficulty}`);
    const glyphs = ['☕', '⚡', '◈', '∞', 'π', '★', '▲', '❖', 'λ', '∑'];
    const deck = shuffleWithRng([...glyphs.slice(0, pairCount), ...glyphs.slice(0, pairCount)], rng);
    return { pairCount, cols: difficulty === 'HARD' ? 5 : 4, totalCards: pairCount * 2, deck };
  }
  if (gameId === 'oddoneout') {
    return { items: generateOddOneOutSet(seed, difficulty).map(({ answer, explanation, ...rest }) => rest) };
  }
  if (gameId === 'pattern') {
    return { items: generatePatternSet(seed, difficulty).map(({ answer, explanation, ...rest }) => rest) };
  }
  if (gameId === 'scramble') {
    return { items: generateWordScrambleSet(seed, difficulty).map(({ answer, ...rest }) => rest) };
  }
  if (gameId === 'riddles') {
    return { items: generateRiddlesSet(seed, difficulty).map(({ answer, explanation, ...rest }) => rest) };
  }
  if (gameId === 'math') {
    return { items: generateMathSet(seed, difficulty).map(({ answer, ...rest }) => rest) };
  }
  if (gameId === 'reaction') {
    const sched = generateReactionSchedule(seed, difficulty);
    return { target: sched.target, trials: sched.trials.map(({ isTarget, ...rest }) => rest) };
  }
  // 2048
  return { gridSize: 4 };
}

function checkSingleArenaItem(session, index, userAnswer) {
  const { game_id: gameId, difficulty, seed } = session;
  if (gameId === 'riddles') {
    const items = generateRiddlesSet(seed, difficulty);
    const item = items[Number(index)];
    if (!item) return null;
    const cleanAns = String(userAnswer || '').trim().toUpperCase();
    return {
      isCorrect: cleanAns === item.answer,
      correctOption: item.answer,
      explanation: item.explanation
    };
  }
  return null;
}

function computeAntiGuessScore({ correctCount, totalItems, mistakes, timeTakenSeconds, difficulty, completed }) {
  const diffMult = DIFF_MULT[difficulty] || 1.0;
  const safeTotal = Math.max(1, totalItems);
  const accuracy = Math.min(1, Math.max(0, correctCount / safeTotal));
  // Anti-guess gate: less than 25% accuracy on multi-item challenges yields 0 score
  if (safeTotal > 1 && accuracy < 0.25 && !completed) {
    return { score: 0, xpEarned: 5 };
  }
  const basePoints = Math.round(accuracy * 600 * diffMult);
  const speedWindow = Math.max(30, safeTotal * 20);
  const timeBonus = completed && accuracy >= 0.5
    ? Math.round(Math.max(0, 1 - timeTakenSeconds / speedWindow) * 220 * diffMult)
    : 0;
  const penalty = Math.min(basePoints, mistakes * 35);
  const score = Math.max(0, basePoints + timeBonus - penalty);
  const xpEarned = completed
    ? Math.max(20, Math.round(score / 8 + 25 * diffMult))
    : Math.max(5, Math.round(score / 12));
  return { score, xpEarned };
}

function gradeArenaSubmission(session, payload, elapsedSeconds) {
  const { game_id: gameId, difficulty, seed } = session;
  const timeTaken = Math.max(1, Math.min(3600, Math.round(elapsedSeconds)));
  const extraMistakes = Math.max(0, Math.min(100, Number.parseInt(payload.mistakes ?? 0, 10) || 0));

  if (gameId === 'sudoku') {
    const gridSize = seed.includes(':6:') ? 6 : 4;
    const gen = generateSudokuPuzzle(seed, gridSize, difficulty);
    const check = isValidCompletedSudoku(payload.board, gen.puzzle);
    const hintsUsed = Math.max(0, Math.min(20, Number.parseInt(payload.hintsUsed ?? 0, 10) || 0));
    const mistakes = extraMistakes + hintsUsed;
    const completed = check.valid;
    const { score, xpEarned } = computeAntiGuessScore({
      correctCount: check.valid ? gen.blankCount : 0,
      totalItems: Math.max(1, gen.blankCount),
      mistakes,
      timeTakenSeconds: timeTaken,
      difficulty,
      completed
    });
    return {
      completed,
      correctCount: check.correctCells,
      totalItems: Math.max(1, gen.blankCount),
      mistakes,
      timeTakenSeconds: timeTaken,
      score,
      xpEarned,
      feedback: completed
        ? `Valid ${gridSize}x${gridSize} Sudoku solved cleanly!`
        : 'Board has missing or conflicting numbers.',
      breakdown: []
    };
  }

  if (['sequence', 'oddoneout', 'pattern', 'scramble', 'riddles', 'math'].includes(gameId)) {
    const generator = {
      sequence: generateSequenceSet,
      oddoneout: generateOddOneOutSet,
      pattern: generatePatternSet,
      scramble: generateWordScrambleSet,
      riddles: generateRiddlesSet,
      math: generateMathSet
    }[gameId];
    const items = generator(seed, difficulty);
    const answers = Array.isArray(payload.answers) ? payload.answers : [];
    let correctCount = 0;
    let wrongCount = 0;
    const breakdown = items.map((item, idx) => {
      const rawUser = answers[idx];
      const userNorm = rawUser === null || rawUser === undefined ? '' : String(rawUser).trim().toUpperCase();
      const targetNorm = String(item.answer).trim().toUpperCase();
      const isCorrect = userNorm !== '' && userNorm === targetNorm;
      if (isCorrect) correctCount += 1;
      else if (userNorm !== '') wrongCount += 1;
      return {
        index: idx + 1,
        userAnswer: userNorm || null,
        correctAnswer: targetNorm,
        isCorrect,
        explanation: item.explanation || null
      };
    });
    const hintsUsed = Math.max(0, Math.min(items.length, Number.parseInt(payload.hintsUsed ?? 0, 10) || 0));
    const mistakes = wrongCount + hintsUsed;
    const completed = correctCount >= Math.ceil(items.length * 0.4);
    const { score, xpEarned } = computeAntiGuessScore({
      correctCount,
      totalItems: items.length,
      mistakes,
      timeTakenSeconds: timeTaken,
      difficulty,
      completed
    });
    return {
      completed,
      correctCount,
      totalItems: items.length,
      mistakes,
      timeTakenSeconds: timeTaken,
      score,
      xpEarned,
      feedback: `${correctCount} of ${items.length} correct${mistakes > 0 ? ` (${mistakes} mistake${mistakes === 1 ? '' : 's'})` : ' — zero mistakes!'}`,
      breakdown
    };
  }

  if (gameId === 'memory') {
    const totalPairs = difficulty === 'EASY' ? 6 : difficulty === 'MEDIUM' ? 8 : 10;
    const matchedPairs = Math.max(0, Math.min(totalPairs, Number.parseInt(payload.matchedPairs ?? 0, 10) || 0));
    const moves = Math.max(matchedPairs, Math.min(500, Number.parseInt(payload.moves ?? matchedPairs, 10) || matchedPairs));
    const completed = matchedPairs === totalPairs;
    const mistakes = Math.max(0, moves - totalPairs);
    const { score, xpEarned } = computeAntiGuessScore({
      correctCount: matchedPairs,
      totalItems: totalPairs,
      mistakes: Math.floor(mistakes / 2),
      timeTakenSeconds: timeTaken,
      difficulty,
      completed
    });
    return {
      completed,
      correctCount: matchedPairs,
      totalItems: totalPairs,
      mistakes,
      timeTakenSeconds: timeTaken,
      score,
      xpEarned,
      feedback: completed ? `Matched all ${totalPairs} pairs in ${moves} moves!` : `Matched ${matchedPairs}/${totalPairs} pairs.`,
      breakdown: []
    };
  }

  if (gameId === 'reaction') {
    const sched = generateReactionSchedule(seed, difficulty);
    const results = Array.isArray(payload.rounds) ? payload.rounds : [];
    let hits = 0;
    let falseAlarms = 0;
    let totalReactionMs = 0;
    let totalTargets = 0;
    sched.trials.forEach((trial, idx) => {
      if (trial.isTarget) totalTargets += 1;
      const r = results[idx] || {};
      const clicked = Boolean(r.clicked);
      const rx = Number(r.reactionMs);
      if (trial.isTarget && clicked) {
        // Reject physically impossible < 80ms automated script clicks
        if (Number.isFinite(rx) && rx >= 80 && rx <= 3000) {
          hits += 1;
          totalReactionMs += rx;
        }
      } else if (!trial.isTarget && clicked) {
        falseAlarms += 1;
      }
    });
    const avgMs = hits > 0 ? Math.round(totalReactionMs / hits) : 0;
    const completed = hits >= Math.ceil(totalTargets * 0.5);
    const diffMult = DIFF_MULT[difficulty] || 1.0;
    const speedFactor = avgMs > 0 ? Math.max(0, (900 - avgMs) / 900) : 0;
    const rawScore = Math.round(((hits / Math.max(1, totalTargets)) * 450 + speedFactor * 400) * diffMult);
    const score = Math.max(0, rawScore - falseAlarms * 60);
    const xpEarned = completed ? Math.max(25, Math.round(score / 8 + 20 * diffMult)) : 10;
    return {
      completed,
      correctCount: hits,
      totalItems: totalTargets,
      mistakes: falseAlarms + Math.max(0, totalTargets - hits),
      timeTakenSeconds: timeTaken,
      score,
      xpEarned,
      avgReactionMs: avgMs,
      feedback: hits > 0
        ? `Avg reflex: ${avgMs}ms • ${hits}/${totalTargets} targets • ${falseAlarms} false tap(s)`
        : 'No valid target reactions recorded.',
      breakdown: []
    };
  }

  // 2048 Arena
  const movesCount = Math.max(0, Math.min(5000, Number.parseInt(payload.movesCount ?? 0, 10) || 0));
  const claimedScore = Math.max(0, Math.min(250000, Number.parseInt(payload.gameScore ?? 0, 10) || 0));
  const check2048 = isValid2048Board(payload.board, claimedScore, movesCount);
  if (!check2048) {
    return {
      completed: false,
      correctCount: 0,
      totalItems: 1,
      mistakes: 1,
      timeTakenSeconds: timeTaken,
      score: 0,
      xpEarned: 5,
      maxTile: 0,
      feedback: 'Invalid 2048 board state rejected.',
      breakdown: []
    };
  }
  const maxTile = check2048.maxTile;
  const completed = maxTile >= 128;
  const score = Math.max(10, Math.min(5000, Math.round(claimedScore / 4) + (maxTile >= 512 ? 150 : 0)));
  const xpEarned = Math.max(15, Math.min(350, Math.round(score / 10 + 15)));
  return {
    completed,
    correctCount: maxTile,
    totalItems: 2048,
    mistakes: 0,
    timeTakenSeconds: timeTaken,
    score,
    xpEarned,
    maxTile,
    feedback: `Peak tile: ${maxTile} • Board points: ${claimedScore} • Moves: ${movesCount}`,
    breakdown: []
  };
}

function evaluateBadges(existingIds, { totalXp, currentStreak, playedGamesCount, lastPlayResult, gameId }) {
  const owned = new Set(Array.isArray(existingIds) ? existingIds : []);
  const newlyUnlocked = [];
  const grant = (id) => {
    if (!owned.has(id)) {
      owned.add(id);
      newlyUnlocked.push(id);
    }
  };
  if (lastPlayResult.completed) grant('first_spark');
  if (gameId === 'sudoku' && lastPlayResult.completed) grant('sudoku_solver');
  if (gameId === 'reaction' && lastPlayResult.completed && lastPlayResult.avgReactionMs > 0 && lastPlayResult.avgReactionMs < 400) {
    grant('speed_demon');
  }
  if (currentStreak >= 3) grant('streak_3');
  if (lastPlayResult.completed && lastPlayResult.mistakes === 0 && lastPlayResult.correctCount === lastPlayResult.totalItems && lastPlayResult.totalItems > 1) {
    grant('sharp_mind');
  }
  if (gameId === '2048' && (lastPlayResult.maxTile || 0) >= 512) grant('tile_512');
  if (playedGamesCount >= 5) grant('all_rounder');
  if (totalXp >= 1000) grant('xp_1000');
  return { badges: [...owned], newlyUnlocked };
}

function computeNextStreak(lastPlayDate, currentStreak, longestStreak, todayStr) {
  let nextStreak = Number(currentStreak) || 0;
  if (!lastPlayDate) {
    nextStreak = 1;
  } else if (lastPlayDate === todayStr) {
    nextStreak = Math.max(1, nextStreak);
  } else {
    const lastMs = Date.parse(`${lastPlayDate}T00:00:00Z`);
    const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
    const diffDays = Math.round((todayMs - lastMs) / 86400000);
    nextStreak = diffDays === 1 ? nextStreak + 1 : 1;
  }
  const nextLongest = Math.max(Number(longestStreak) || 0, nextStreak);
  return { nextStreak, nextLongest };
}

async function fetchArenaLeaderboard(db, limit = 15) {
  const rows = await db.all(`
    SELECT u.id, u.full_name, u.username, u.usn,
           COALESCE(p.total_xp, 0) AS total_xp,
           COALESCE(p.current_streak, 0) AS current_streak,
           COALESCE(COUNT(s.id), 0) AS games_played,
           COALESCE(SUM(CASE WHEN s.completed = 1 THEN 1 ELSE 0 END), 0) AS games_completed,
           COALESCE(MAX(s.score), 0) AS highest_score,
           COALESCE(AVG(s.score), 0) AS avg_score
    FROM users u
    LEFT JOIN arena_profiles p ON p.student_id = u.id
    LEFT JOIN arena_scores s ON s.student_id = u.id
    WHERE u.role = 'STUDENT' AND u.active = 1
    GROUP BY u.id, u.full_name, u.username, u.usn, p.total_xp, p.current_streak
    HAVING COALESCE(p.total_xp, 0) > 0 OR COUNT(s.id) > 0
    ORDER BY total_xp DESC, highest_score DESC, games_completed DESC, u.full_name ASC
    LIMIT ?
  `, [limit]);

  return rows.map((r, i) => ({
    rank: i + 1,
    studentId: Number(r.id),
    fullName: r.full_name,
    username: r.username,
    usn: r.usn || null,
    totalXp: Number(r.total_xp || 0),
    currentStreak: Number(r.current_streak || 0),
    gamesPlayed: Number(r.games_played || 0),
    gamesCompleted: Number(r.games_completed || 0),
    highestScore: Number(r.highest_score || 0),
    averageScore: Math.round(Number(r.avg_score || 0))
  }));
}

async function fetchStudentArenaDashboard(db, studentId) {
  const today = getTodayIsoDate();
  const daily = getDailyChallenge(today);

  const [profileRow, statsRow, recentRows, bestByGameRows, dailyDoneRow, leaderboard] = await Promise.all([
    db.get('SELECT total_xp, current_streak, longest_streak, last_play_date, badges_json FROM arena_profiles WHERE student_id = ?', [studentId]),
    db.get(`
      SELECT COUNT(*) AS games_played,
             COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS games_completed,
             COALESCE(MAX(score), 0) AS highest_score,
             COALESCE(AVG(score), 0) AS avg_score
      FROM arena_scores
      WHERE student_id = ?
    `, [studentId]),
    db.all(`
      SELECT id, game_id, difficulty, is_daily_challenge, completed, correct_count, total_items,
             mistakes, time_taken_seconds, score, xp_earned, played_at
      FROM arena_scores
      WHERE student_id = ?
      ORDER BY played_at DESC, id DESC
      LIMIT 15
    `, [studentId]),
    db.all(`
      SELECT game_id, MAX(score) AS best_score, COUNT(*) AS plays
      FROM arena_scores
      WHERE student_id = ?
      GROUP BY game_id
    `, [studentId]),
    db.get(`
      SELECT 1 FROM arena_scores
      WHERE student_id = ? AND is_daily_challenge = 1 AND challenge_date = ? AND completed = 1
      LIMIT 1
    `, [studentId, today]),
    fetchArenaLeaderboard(db, 10)
  ]);

  let badgeIds = [];
  if (profileRow?.badges_json) {
    try { badgeIds = JSON.parse(profileRow.badges_json); } catch { badgeIds = []; }
  }
  const personalBests = {};
  for (const b of bestByGameRows) {
    personalBests[b.game_id] = { bestScore: Number(b.best_score || 0), plays: Number(b.plays || 0) };
  }

  return {
    games: ARENA_GAMES,
    badgesCatalog: ARENA_BADGES,
    dailyChallenge: { ...daily, completedToday: Boolean(dailyDoneRow) },
    profile: {
      totalXp: Number(profileRow?.total_xp || 0),
      currentStreak: Number(profileRow?.current_streak || 0),
      longestStreak: Number(profileRow?.longest_streak || 0),
      lastPlayDate: profileRow?.last_play_date || null,
      earnedBadges: badgeIds
    },
    stats: {
      gamesPlayed: Number(statsRow?.games_played || 0),
      gamesCompleted: Number(statsRow?.games_completed || 0),
      highestScore: Number(statsRow?.highest_score || 0),
      averageScore: Math.round(Number(statsRow?.avg_score || 0))
    },
    personalBests,
    recentHistory: recentRows.map((r) => ({
      id: Number(r.id),
      gameId: r.game_id,
      gameName: ARENA_GAME_MAP.get(r.game_id)?.name || r.game_id,
      difficulty: r.difficulty,
      isDailyChallenge: Number(r.is_daily_challenge) === 1,
      completed: Number(r.completed) === 1,
      correctCount: Number(r.correct_count),
      totalItems: Number(r.total_items),
      mistakes: Number(r.mistakes),
      timeTakenSeconds: Number(r.time_taken_seconds),
      score: Number(r.score),
      xpEarned: Number(r.xp_earned),
      playedAt: r.played_at
    })),
    leaderboard
  };
}

async function fetchAdminArenaAnalytics(db) {
  const [summaryRow, studentsRow, gameRows, leaderboard, recentPlays] = await Promise.all([
    db.get(`
      SELECT COUNT(*) AS total_plays,
             COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_plays,
             COUNT(DISTINCT student_id) AS active_players,
             COALESCE(AVG(score), 0) AS avg_score,
             COALESCE(MAX(score), 0) AS top_score,
             COALESCE(SUM(xp_earned), 0) AS total_xp_awarded
      FROM arena_scores
    `),
    db.get("SELECT COUNT(*) AS total_students FROM users WHERE role = 'STUDENT' AND active = 1"),
    db.all(`
      SELECT game_id,
             COUNT(*) AS plays,
             COUNT(DISTINCT student_id) AS unique_players,
             COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_count,
             COALESCE(AVG(score), 0) AS avg_score,
             COALESCE(MAX(score), 0) AS max_score
      FROM arena_scores
      GROUP BY game_id
      ORDER BY plays DESC
    `),
    fetchArenaLeaderboard(db, 20),
    db.all(`
      SELECT s.id, s.game_id, s.difficulty, s.completed, s.score, s.xp_earned, s.time_taken_seconds, s.played_at,
             u.full_name, u.usn, u.username
      FROM arena_scores s
      JOIN users u ON u.id = s.student_id
      ORDER BY s.played_at DESC, s.id DESC
      LIMIT 20
    `)
  ]);

  const totalStudents = Number(studentsRow?.total_students || 0);
  const activePlayers = Number(summaryRow?.active_players || 0);
  const engagementRate = totalStudents > 0 ? Math.round((activePlayers * 1000) / totalStudents) / 10 : 0;

  return {
    summary: {
      totalStudents,
      activePlayers,
      engagementRate,
      totalPlays: Number(summaryRow?.total_plays || 0),
      completedPlays: Number(summaryRow?.completed_plays || 0),
      averageScore: Math.round(Number(summaryRow?.avg_score || 0)),
      topScore: Number(summaryRow?.top_score || 0),
      totalXpAwarded: Number(summaryRow?.total_xp_awarded || 0)
    },
    gameStats: ARENA_GAMES.map((g) => {
      const row = gameRows.find((r) => r.game_id === g.id);
      return {
        gameId: g.id,
        name: g.name,
        category: g.category,
        plays: Number(row?.plays || 0),
        uniquePlayers: Number(row?.unique_players || 0),
        completedCount: Number(row?.completed_count || 0),
        averageScore: Math.round(Number(row?.avg_score || 0)),
        maxScore: Number(row?.max_score || 0)
      };
    }),
    leaderboard,
    recentPlays: recentPlays.map((p) => ({
      id: Number(p.id),
      studentName: p.full_name,
      usn: p.usn || null,
      username: p.username,
      gameId: p.game_id,
      gameName: ARENA_GAME_MAP.get(p.game_id)?.name || p.game_id,
      difficulty: p.difficulty,
      completed: Number(p.completed) === 1,
      score: Number(p.score),
      xpEarned: Number(p.xp_earned),
      timeTakenSeconds: Number(p.time_taken_seconds),
      playedAt: p.played_at
    }))
  };
}

module.exports = {
  ARENA_GAMES,
  ARENA_GAME_MAP,
  ARENA_BADGES,
  DIFFICULTIES,
  getTodayIsoDate,
  getDailyChallenge,
  generateSudokuPuzzle,
  isValidCompletedSudoku,
  buildClientChallenge,
  checkSingleArenaItem,
  gradeArenaSubmission,
  evaluateBadges,
  computeNextStreak,
  fetchStudentArenaDashboard,
  fetchAdminArenaAnalytics
};
