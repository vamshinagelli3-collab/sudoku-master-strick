// Sudoku Master strick — Stage 4
// Fresh 9x9 puzzle generation, uniqueness checking and six difficulty choices.

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "sudokuMasterStrick_stage8";
const PROGRESS_KEY = "sudokuMasterStrick_levelProgress_v1";
const DAILY_KEY = "sudokuMasterStrick_dailyStreak_v1";
let dailyData = { currentStreak: 0, longestStreak: 0, lastCompletedDate: "", completedDates: [], badges: [] };

const STATS_KEY = "sudokuMasterStrick_statistics_v1";
function emptyStats() {
  return { gamesStarted: 0, completed: 0, wins: 0, losses: 0, totalWinSeconds: 0, bestSeconds: null, records: {} };
}
let statsData = emptyStats();
function loadStats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATS_KEY) || "null");
    if (saved && typeof saved === "object") statsData = { ...emptyStats(), ...saved, records: saved.records || {} };
  } catch (error) { statsData = emptyStats(); }
  renderStats();
}
function saveStats() {
  localStorage.setItem(STATS_KEY, JSON.stringify(statsData));
  renderStats();
}
function statsRecordKey(mode, difficulty, size = 9) { return `${mode}|${difficulty}|${size}`; }
function recordGameStarted() {
  statsData.gamesStarted += 1;
  saveStats();
}
function recordGameFinished(result) {
  if (state.statsRecorded) return;
  state.statsRecorded = true;
  if (result === "loss") {
    statsData.losses += 1;
  } else {
    statsData.completed += 1;
    statsData.wins += 1;
    statsData.totalWinSeconds += Number(state.seconds || 0);
    statsData.bestSeconds = statsData.bestSeconds === null
      ? Number(state.seconds || 0)
      : Math.min(statsData.bestSeconds, Number(state.seconds || 0));
    const key = statsRecordKey(state.mode, state.difficulty, state.boardSize || 9);
    const old = statsData.records[key] || { mode: state.mode, difficulty: state.difficulty, boardSize: state.boardSize || 9, wins: 0, bestSeconds: null };
    old.wins += 1;
    old.bestSeconds = old.bestSeconds === null
      ? Number(state.seconds || 0)
      : Math.min(old.bestSeconds, Number(state.seconds || 0));
    statsData.records[key] = old;
  }
  saveStats();
}
function renderStats() {
  const set = (id, value) => { const el = $(id); if (el) el.textContent = String(value); };
  if (!$("statGames")) return;
  set("statGames", statsData.gamesStarted || 0);
  set("statCompleted", statsData.completed || 0);
  set("statWins", statsData.wins || 0);
  set("statLosses", statsData.losses || 0);
  const average = statsData.completed ? Math.round(statsData.totalWinSeconds / statsData.completed) : null;
  set("statAverage", average === null ? "—" : formatTime(average));
  set("statBest", statsData.bestSeconds === null || statsData.bestSeconds === undefined ? "—" : formatTime(statsData.bestSeconds));
  const body = $("statsBreakdown");
  body.innerHTML = "";
  const rows = Object.values(statsData.records || {}).sort((a,b) =>
    a.mode.localeCompare(b.mode) || a.difficulty.localeCompare(b.difficulty));
  if (!rows.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td"); td.colSpan = 5;
    td.textContent = "Complete a game to see your records.";
    tr.appendChild(td); body.appendChild(tr); return;
  }
  rows.forEach(record => {
    const tr = document.createElement("tr");
    [record.mode === "assisted" ? "Assisted" : "Newspaper", `${record.boardSize || 9} × ${record.boardSize || 9}`, record.difficulty,
      formatTime(record.bestSeconds), record.wins].forEach(value => {
      const td = document.createElement("td"); td.textContent = String(value); tr.appendChild(td);
    });
    body.appendChild(tr);
  });
}
function resetStats() {
  if (!window.confirm("Reset all Sudoku statistics on this browser? Your levels, stars, daily streak and saved game will not be changed.")) return;
  statsData = emptyStats();
  saveStats();
}

const TOTAL_LEVELS = 30;
const STAR_TARGET_SECONDS = {
  Beginner: 6 * 60, Easy: 8 * 60, Medium: 12 * 60,
  High: 16 * 60, Difficult: 20 * 60, Expert: 25 * 60
};
let selectedLevel = 0;
let levelProgress = {};
const DIFFICULTY_CLUES = {
  Beginner: [40, 45],
  Easy: [36, 39],
  Medium: [32, 35],
  High: [28, 31],
  Difficult: [25, 27],
  Expert: [23, 24]
};

let puzzleStart = [];
let solution = [];
let state = {
  mode: "assisted",
  difficulty: "Medium",
  boardSize: 9,
  board: [],
  selected: null,
  lives: 3,
  mistakes: 0,
  seconds: 0,
  notesMode: false,
  notes: {},
  finished: false,
  paused: false,
  rating: 0,
  level: 0
};
let timerId = null;

function copyBoard(board) { return board.map(row => [...row]); }
function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function cellKey(r,c) { return `${r}-${c}`; }
function isFixed(r,c) { return puzzleStart[r]?.[c] !== 0; }

// Symbols: 1–9 followed by A–G for values 10–16.
function symbolFor(value) {
  return value >= 1 && value <= 9 ? String(value) : String.fromCharCode(55 + value);
}
function boxWidthForSize(size) { return Math.sqrt(size); }

// Create a valid completed board for 9x9 or 16x16 Sudoku.
function generateSolvedBoard(size = 9) {
  const box = boxWidthForSize(size);
  const groups = Array.from({length:box}, (_,i) => i);
  const bands = shuffle(groups);
  const stacks = shuffle(groups);
  const rows = bands.flatMap(b => shuffle(groups).map(r => b*box+r));
  const cols = stacks.flatMap(s => shuffle(groups).map(c => s*box+c));
  const digits = shuffle(Array.from({length:size}, (_,i) => i+1));
  const pattern = (r,c) => (r*box + Math.floor(r/box) + c) % size;
  return rows.map(r => cols.map(c => digits[pattern(r,c)]));
}

// Count solutions using a minimum-remaining-values search; stop at two.
function countSolutions(input) {
  const size = input.length;
  const box = boxWidthForSize(size);
  const board = copyBoard(input);
  let count = 0, nodes = 0;
  function candidates(r,c) {
    const used = new Set();
    for (let i=0;i<size;i++) {
      if (board[r][i]) used.add(board[r][i]);
      if (board[i][c]) used.add(board[i][c]);
    }
    const br = Math.floor(r/box)*box, bc = Math.floor(c/box)*box;
    for (let rr=br;rr<br+box;rr++) for (let cc=bc;cc<bc+box;cc++) {
      if (board[rr][cc]) used.add(board[rr][cc]);
    }
    return Array.from({length:size}, (_,i) => i+1).filter(n => !used.has(n));
  }
  function search() {
    if (count >= 2) return;
    nodes++;
    let best = null, bestOptions = null;
    for (let r=0;r<size;r++) for (let c=0;c<size;c++) {
      if (board[r][c] !== 0) continue;
      const opts = candidates(r,c);
      if (!opts.length) return;
      if (!bestOptions || opts.length < bestOptions.length) {
        best = [r,c]; bestOptions = opts;
        if (opts.length === 1) break;
      }
    }
    if (!best) { count++; return; }
    const [r,c] = best;
    for (const n of bestOptions) {
      board[r][c] = n;
      search();
      board[r][c] = 0;
      if (count >= 2) return;
    }
  }
  search();
  return {count,nodes};
}
function estimateRating(puzzle, searchNodes) {
  const blanks = puzzle.flat().filter(n => n === 0).length;
  return Math.round(blanks * 10 + Math.min(searchNodes, 500) * 0.35);
}
const DIFFICULTY_CLUES_16 = {
  Beginner:[226,230], Easy:[218,225], Medium:[210,217],
  High:[202,209], Difficult:[194,201], Expert:[186,193]
};
function generatePuzzle(difficulty, size = 9) {
  const ranges = size === 16 ? DIFFICULTY_CLUES_16 : DIFFICULTY_CLUES;
  const [minClues,maxClues] = ranges[difficulty] || ranges.Medium;
  const target = minClues + Math.floor(Math.random()*(maxClues-minClues+1));
  let bestPuzzle = null, bestSolution = null, bestClues = size*size, bestNodes = 0;
  // Several independent removal orders help 16x16 puzzles approach their target clue count.
  const attempts = size === 16 ? 100 : 1;
  for (let attempt=0; attempt<attempts; attempt++) {
    const solved = generateSolvedBoard(size);
    const puzzle = copyBoard(solved);
    const positions = shuffle(Array.from({length:size*size},(_,i)=>i));
    let clues = size*size, finalNodes = 0;
    for (const pos of positions) {
      if (clues <= target) break;
      const r=Math.floor(pos/size), c=pos%size, old=puzzle[r][c];
      puzzle[r][c]=0;
      const check=countSolutions(puzzle);
      if (check.count===1) { clues--; finalNodes=check.nodes; }
      else puzzle[r][c]=old;
    }
    if (clues < bestClues) {
      bestClues=clues; bestPuzzle=copyBoard(puzzle); bestSolution=solved; bestNodes=finalNodes;
    }
    if (clues <= target) break;
  }
  const finalCheck=countSolutions(bestPuzzle);
  if (finalCheck.count!==1) return generatePuzzle(difficulty,size);
  return {puzzle:bestPuzzle,solution:bestSolution,rating:estimateRating(bestPuzzle,finalCheck.nodes||bestNodes)};
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function dateFromKey(key) {
  const [y,m,d] = key.split("-").map(Number);
  return new Date(y, m-1, d);
}
function dayDifference(fromKey, toKey) {
  if (!fromKey || !toKey) return Infinity;
  const a = dateFromKey(fromKey);
  const b = dateFromKey(toKey);
  return Math.round((b - a) / 86400000);
}
function seededRandom(seedText) {
  let seed = 2166136261;
  for (let i=0;i<seedText.length;i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return function() {
    seed += 0x6D2B79F5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function generateDailyPuzzle(difficulty, size = 9) {
  const oldRandom = Math.random;
  Math.random = seededRandom(`sudoku-master-strick-${localDateKey()}-${difficulty}-${size}`);
  try {
    return generatePuzzle(difficulty, size);
  } finally {
    Math.random = oldRandom;
  }
}
function loadDailyData() {
  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_KEY) || "null");
    if (saved && typeof saved === "object") dailyData = { ...dailyData, ...saved };
  } catch (e) {
    dailyData = { currentStreak: 0, longestStreak: 0, lastCompletedDate: "", completedDates: [], badges: [] };
  }
  // Recalculate the visible active streak when a calendar day has been missed.
  const today = localDateKey();
  if (dailyData.lastCompletedDate && dayDifference(dailyData.lastCompletedDate, today) > 1) {
    dailyData.currentStreak = 0;
  }
}
function saveDailyData() {
  localStorage.setItem(DAILY_KEY, JSON.stringify(dailyData));
}
function renderDailyPanel() {
  const today = localDateKey();
  const completedToday = dailyData.completedDates.includes(today);
  $("currentStreak").textContent = String(dailyData.currentStreak || 0);
  $("longestStreak").textContent = String(dailyData.longestStreak || 0);
  $("dailyStatus").textContent = completedToday ? "Completed ✓" : "Not played";
  $("dailyDateText").textContent = new Date().toLocaleDateString(undefined, { weekday:"long", month:"long", day:"numeric" });
  $("dailyChallengeButton").textContent = completedToday ? "REPLAY TODAY'S CHALLENGE" : "PLAY TODAY'S CHALLENGE";
  $("dailyRewardText").textContent = completedToday
    ? "Today's challenge is complete. You can replay it, but the daily streak is counted only once per day."
    : "Complete today's challenge to keep your streak alive. One reward per calendar day.";
  [["badge3",3],["badge7",7],["badge30",30]].forEach(([id,days]) => {
    $(id).classList.toggle("earned", (dailyData.badges || []).includes(days));
  });
}
function recordDailyCompletion() {
  const today = localDateKey();
  if (dailyData.completedDates.includes(today)) {
    renderDailyPanel();
    return { alreadyCompleted: true, streak: dailyData.currentStreak || 0, newlyEarned: [] };
  }
  const previousDate = dailyData.lastCompletedDate;
  if (!previousDate) dailyData.currentStreak = 1;
  else if (dayDifference(previousDate, today) === 1) dailyData.currentStreak = (dailyData.currentStreak || 0) + 1;
  else dailyData.currentStreak = 1;

  dailyData.longestStreak = Math.max(dailyData.longestStreak || 0, dailyData.currentStreak);
  dailyData.lastCompletedDate = today;
  dailyData.completedDates = [...new Set([...(dailyData.completedDates || []), today])];
  const newlyEarned = [];
  [3,7,30].forEach(days => {
    if (dailyData.currentStreak >= days && !(dailyData.badges || []).includes(days)) {
      dailyData.badges.push(days);
      newlyEarned.push(days);
    }
  });
  saveDailyData();
  renderDailyPanel();
  return { alreadyCompleted: false, streak: dailyData.currentStreak, newlyEarned };
}
function startDailyChallenge() {
  stopTimer();
  const difficulty = $("difficultySelect").value || "Medium";
  const boardSize = Number($("boardSizeSelect").value || 9);
  const generated = generateDailyPuzzle(difficulty, boardSize);
  puzzleStart = generated.puzzle;
  solution = generated.solution;
  state = {
    mode: "assisted", difficulty, boardSize, board: copyBoard(puzzleStart), selected: null,
    lives: 3, mistakes: 0, seconds: 0, notesMode: false, notes: {},
    finished: false, paused: false, rating: generated.rating, level: selectedLevel,
    isDaily: true, dailyDate: localDateKey(), statsRecorded: false
  };
  recordGameStarted();
  saveGame();
  hideNewspaperResult();
  hideMessage();
  showGame();
}

function getDifficultyProgress(difficulty = $("difficultySelect").value || "Medium") {
  if (!levelProgress[difficulty]) {
    levelProgress[difficulty] = { unlocked: 0, levels: {} };
  }
  return levelProgress[difficulty];
}
function loadLevelProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
    levelProgress = saved && typeof saved === "object" ? saved : {};
  } catch (e) {
    levelProgress = {};
  }
}
function saveLevelProgress() {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(levelProgress));
}
function starsForCompletion(seconds, difficulty) {
  const baseTarget = STAR_TARGET_SECONDS[difficulty] || STAR_TARGET_SECONDS.Medium;
  const target = state.boardSize === 16 ? baseTarget * 3 : baseTarget;
  if (seconds <= target) return 3;
  if (seconds <= target * 2) return 2;
  return 1;
}
function recordLevelCompletion() {
  const difficulty = state.difficulty || "Medium";
  const level = Number(state.level || 0);
  const progress = getDifficultyProgress(difficulty);
  const key = String(level);
  const earned = starsForCompletion(state.seconds, difficulty);
  const previous = progress.levels[key] || { stars: 0, bestSeconds: null, completed: false };
  const bestSeconds = previous.bestSeconds === null || previous.bestSeconds === undefined
    ? state.seconds : Math.min(previous.bestSeconds, state.seconds);
  progress.levels[key] = {
    completed: true,
    stars: Math.max(previous.stars || 0, earned),
    bestSeconds
  };
  progress.unlocked = Math.min(TOTAL_LEVELS - 1, Math.max(progress.unlocked || 0, level + 1));
  saveLevelProgress();
  renderLevelMap();
  return { stars: earned, bestSeconds, isNewLevel: !previous.completed };
}
function renderLevelMap() {
  const difficulty = $("difficultySelect").value || "Medium";
  const progress = getDifficultyProgress(difficulty);
  const unlocked = Math.max(0, Math.min(TOTAL_LEVELS - 1, Number(progress.unlocked || 0)));
  const map = $("levelMap");
  if (!map) return;
  map.innerHTML = "";
  for (let level = 0; level < TOTAL_LEVELS; level++) {
    const record = progress.levels[String(level)] || {};
    const isUnlocked = level <= unlocked;
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "level-tile" + (level === selectedLevel ? " selected" : "") + (!isUnlocked ? " locked" : "");
    tile.disabled = !isUnlocked;
    tile.setAttribute("aria-label", isUnlocked ? `Level ${level}${record.completed ? `, ${record.stars} stars` : ""}` : `Level ${level}, locked`);
    if (isUnlocked) {
      const number = document.createElement("span");
      number.className = "level-number";
      number.textContent = level;
      const stars = document.createElement("span");
      stars.className = "level-stars";
      stars.textContent = record.completed ? "★".repeat(record.stars || 1) + "☆".repeat(3-(record.stars || 1)) : "☆☆☆";
      tile.append(number, stars);
      tile.addEventListener("click", () => {
        selectedLevel = level;
        renderLevelMap();
      });
    } else {
      const lock = document.createElement("span");
      lock.className = "level-lock";
      lock.textContent = "🔒";
      const number = document.createElement("span");
      number.className = "level-number";
      number.textContent = level;
      tile.append(lock, number);
    }
    map.appendChild(tile);
  }
  $("levelCount").textContent = `${unlocked + 1} / ${TOTAL_LEVELS} unlocked`;
  const completedCount = Object.values(progress.levels).filter(item => item && item.completed).length;
  $("levelProgressText").textContent = `${completedCount} of ${TOTAL_LEVELS} levels completed · Level ${selectedLevel} selected`;
}
function updateLevelResult(record) {
  const oldDetails = $("resultDetails");
  if (!oldDetails || !record) return;
  const level = Number(state.level || 0);
  const nextLevel = Math.min(TOTAL_LEVELS - 1, level + 1);
  const progress = getDifficultyProgress(state.difficulty);
  const nextUnlocked = nextLevel <= Number(progress.unlocked || 0);
  const levelLine = document.createElement("div");
  levelLine.className = "result-detail";
  const label = document.createElement("span");
  label.textContent = "LEVEL REWARD";
  const value = document.createElement("strong");
  value.textContent = `${"★".repeat(record.stars)}${"☆".repeat(3-record.stars)} · Level ${level}`;
  levelLine.append(label, value);
  oldDetails.appendChild(levelLine);
  const unlockLine = document.createElement("div");
  unlockLine.className = "result-detail";
  const unlockLabel = document.createElement("span");
  unlockLabel.textContent = "NEXT LEVEL";
  const unlockValue = document.createElement("strong");
  unlockValue.textContent = level === TOTAL_LEVELS - 1 ? "All demo levels completed!" : (nextUnlocked ? `Level ${nextLevel} unlocked` : "Keep playing");
  unlockLine.append(unlockLabel, unlockValue);
  oldDetails.appendChild(unlockLine);
}

function saveGame() {
  const payload = {
    ...state,
    puzzleStart: copyBoard(puzzleStart),
    solution: copyBoard(solution),
    savedAt: Date.now()
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}
function loadGame() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.board) || ![9,16].includes(saved.board.length) ||
        !saved.board.every(row => Array.isArray(row) && row.length === saved.board.length) ||
        !Array.isArray(saved.puzzleStart) || !Array.isArray(saved.solution)) return false;
    puzzleStart = copyBoard(saved.puzzleStart);
    solution = copyBoard(saved.solution);
    state = { ...state, ...saved, selected: null, paused: false };
    return true;
  } catch (e) { return false; }
}
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("sudokuMasterStrick_theme", theme);
  $("themeButton").textContent = theme === "dark" ? "☾" : "☀";
}
function toggleTheme() {
  const current = document.documentElement.dataset.theme || "light";
  setTheme(current === "light" ? "dark" : "light");
}
function showHome() {
  $("homeScreen").classList.remove("hidden");
  $("gameScreen").classList.add("hidden");
  stopTimer();
}
function showGame() {
  $("homeScreen").classList.add("hidden");
  $("gameScreen").classList.remove("hidden");
  render();
  startTimer();
}
function startNewGame(mode) {
  stopTimer();
  const difficulty = $("difficultySelect").value || state.difficulty || "Medium";
  const boardSize = Number($("boardSizeSelect").value || 9);
  const generated = generatePuzzle(difficulty, boardSize);
  puzzleStart = generated.puzzle;
  solution = generated.solution;
  state = {
    mode, difficulty, boardSize, board: copyBoard(puzzleStart), selected: null, lives: 3, mistakes: 0,
    seconds: 0, notesMode: false, notes: {}, finished: false, paused: false,
    rating: generated.rating,
    level: selectedLevel,
    isDaily: false,
    dailyDate: "",
    statsRecorded: false
  };
  recordGameStarted();
  saveGame();
  hideNewspaperResult();
  hideMessage();
  showGame();
}
function startTimer() {
  stopTimer();
  if (state.finished || state.lives <= 0) return;
  timerId = setInterval(() => {
    state.seconds += 1;
    updateStatus();
    saveGame();
  }, 1000);
}
function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}
function updateStatus() {
  $("timer").textContent = formatTime(state.seconds);
  $("hearts").textContent = "♥ ".repeat(state.lives).trim() || "—";
  $("mistakes").textContent = state.mistakes;
  $("livesCard").classList.toggle("hidden", state.mode !== "assisted");
  $("mistakesCard").classList.toggle("hidden", state.mode !== "assisted");
  $("completeButton").classList.toggle("hidden", state.mode !== "newspaper");
  document.querySelectorAll(".assisted-only").forEach(el => el.classList.toggle("hidden", state.mode !== "assisted"));
  $("modePill").textContent = state.mode === "assisted" ? "ASSISTED MODE" : "NEWSPAPER MODE";
  $("gameTitle").textContent = state.isDaily ? "Today's Daily Sudoku" : `Level ${state.level ?? 0} · Classic Sudoku`;
  $("dailyGameTag").classList.toggle("hidden", !state.isDaily);
  $("notesButton").querySelector("small").textContent = state.notesMode ? "ON" : "OFF";
  $("notesButton").classList.toggle("active", state.notesMode);
  const size = Number(state.boardSize || 9);
  const box = boxWidthForSize(size);
  const symbols = size === 16 ? "1–9 and A–G" : "1–9";
  $("difficultyDescription").textContent = `${size} × ${size} board · ${state.difficulty} difficulty · Fill every row, column and ${box} × ${box} box with ${symbols}.`;
}
function render() {
  const boardEl = $("board");
  boardEl.innerHTML = "";
  const size = Number(state.boardSize || 9);
  const box = boxWidthForSize(size);
  const selectedValue = state.selected ? state.board[state.selected.r][state.selected.c] : 0;
  boardEl.className = `sudoku-board size-${size}`;
  boardEl.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
  $("numberPad").classList.toggle("size-16", size === 16);
  document.querySelectorAll(".number-button").forEach(btn => {
    const n = Number(btn.dataset.number);
    btn.classList.toggle("hidden", n > size);
    btn.textContent = symbolFor(n);
  });
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const value = state.board[r][c];
      const cell = document.createElement("button");
      cell.className = "cell";
      cell.type = "button";
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `Row ${r+1}, column ${c+1}${value ? `, ${value}` : ", empty"}`);
      if (isFixed(r,c)) cell.classList.add("fixed");
      if ((c+1)%box===0 && c!==size-1) cell.classList.add("box-right");
      if ((r+1)%box===0 && r!==size-1) cell.classList.add("box-bottom");
      if (state.selected) {
        const {r:sr,c:sc} = state.selected;
        if (r === sr || c === sc || (Math.floor(r/box) === Math.floor(sr/box) && Math.floor(c/box) === Math.floor(sc/box))) cell.classList.add("related");
        if (r === sr && c === sc) cell.classList.add("selected");
        if (selectedValue && value === selectedValue) cell.classList.add("same-number");
      }
      if (state.mode === "assisted" && value && !isFixed(r,c) && value !== solution[r][c]) cell.classList.add("error");
      if (value) {
        cell.textContent = symbolFor(value);
      } else {
        const notes = state.notes[cellKey(r,c)] || [];
        if (notes.length) {
          const noteGrid = document.createElement("span");
          noteGrid.className = "notes";
          for (let n = 1; n <= size; n++) {
            const note = document.createElement("span");
            note.textContent = notes.includes(n) ? symbolFor(n) : "";
            noteGrid.appendChild(note);
          }
          cell.appendChild(noteGrid);
        }
      }
      cell.addEventListener("click", () => {
        if (state.finished || state.lives <= 0 || isFixed(r,c)) {
          if (isFixed(r,c)) $("selectionHint").textContent = "This is a starting number and cannot be changed.";
          return;
        }
        state.selected = {r,c};
        $("selectionHint").textContent = `Selected row ${r+1}, column ${c+1}. Choose a number below.`;
        render();
      });
      boardEl.appendChild(cell);
    }
  }
  updateStatus();
  document.querySelectorAll(".number-button").forEach(btn => btn.disabled = state.finished || state.lives <= 0);
  $("notesButton").disabled = state.finished || state.lives <= 0;
  $("eraseButton").disabled = state.finished || state.lives <= 0;
  $("hintButton").disabled = state.finished || state.lives <= 0;
  $("selectionHint").textContent = state.selected ? `Selected row ${state.selected.r+1}, column ${state.selected.c+1}. Choose a number below.` : "Choose an empty square, then tap a number.";
}
function showMessage(text, type = "") {
  const box = $("message");
  box.textContent = text;
  box.className = `message ${type}`.trim();
  box.classList.remove("hidden");
}
function hideMessage() { $("message").classList.add("hidden"); }
function hideNewspaperResult() {
  $("newspaperResult").classList.add("hidden");
  $("newspaperResult").classList.remove("success");
}
function showNewspaperResult(title, text, success = false, details = null) {
  hideMessage();
  const panel = $("newspaperResult");
  panel.classList.remove("hidden");
  panel.classList.toggle("success", success);
  $("resultSymbol").textContent = success ? "✓" : "…";
  $("resultTitle").textContent = title;
  $("resultText").textContent = text;
  const detailsBox = $("resultDetails");
  if (details) {
    detailsBox.innerHTML = "";
    for (const item of details) {
      const block = document.createElement("div");
      block.className = "result-detail";
      const label = document.createElement("span");
      label.textContent = item.label;
      const value = document.createElement("strong");
      value.textContent = item.value;
      block.append(label, value);
      detailsBox.appendChild(block);
    }
    detailsBox.classList.remove("hidden");
  } else {
    detailsBox.classList.add("hidden");
    detailsBox.innerHTML = "";
  }
}
function enterNumber(number) {
  if (!state.selected || state.finished || state.lives <= 0) {
    if (!state.selected) $("selectionHint").textContent = "First choose an empty square on the board.";
    return;
  }
  const {r,c} = state.selected;
  if (isFixed(r,c)) return;
  if (state.mode === "newspaper") hideNewspaperResult();
  if (state.notesMode) {
    const key = cellKey(r,c);
    const current = state.notes[key] || [];
    state.notes[key] = current.includes(number) ? current.filter(n => n !== number) : [...current, number].sort();
    saveGame(); render(); return;
  }
  if (state.mode === "assisted" && number !== solution[r][c]) {
    state.board[r][c] = number;
    state.mistakes += 1;
    state.lives -= 1;
    delete state.notes[cellKey(r,c)];
    showMessage(symbolFor(number) + " is not correct. " + state.lives + " " + (state.lives === 1 ? "life" : "lives") + " remaining.", "error-message");
    if (state.lives <= 0) {
      state.finished = true;
      stopTimer();
      recordGameFinished("loss");
      showMessage("GAME OVER — You used all 3 lives. Start a new game to try again.", "error-message");
    }
  } else {
    state.board[r][c] = number;
    delete state.notes[cellKey(r,c)];
    hideMessage();
    if (state.mode === "assisted" && isSolved()) finishAssisted();
  }
  saveGame();
  render();
}
function isSolved() {
  const size=Number(state.boardSize||9);
  for (let r=0;r<size;r++) for (let c=0;c<size;c++) if (state.board[r][c]!==solution[r][c]) return false;
  return true;
}
function finishAssisted() {
  if (state.finished) return;
  state.finished = true;
  stopTimer();
  recordGameFinished("win");
  if (state.isDaily) {
    const dailyReward = recordDailyCompletion();
    const extra = dailyReward.newlyEarned.length
      ? ` New badge${dailyReward.newlyEarned.length > 1 ? "s" : ""}: ${dailyReward.newlyEarned.map(n => `${n}-day streak`).join(", ")}!`
      : "";
    const repeat = dailyReward.alreadyCompleted ? " Today's streak was already counted." : ` Current streak: ${dailyReward.streak} day${dailyReward.streak === 1 ? "" : "s"}.`;
    showMessage(`DAILY CHALLENGE COMPLETE! Time: ${formatTime(state.seconds)}.${repeat}${extra}`, "success-message");
  } else {
    const reward = recordLevelCompletion();
    showMessage(`SUCCESS! Level ${state.level} completed in ${formatTime(state.seconds)}. You earned ${reward.stars} star${reward.stars === 1 ? "" : "s"}!`, "success-message");
  }
  saveGame();
}
function eraseSelected() {
  if (!state.selected || state.finished || state.lives <= 0) return;
  const {r,c} = state.selected;
  if (isFixed(r,c)) return;
  state.board[r][c] = 0;
  delete state.notes[cellKey(r,c)];
  hideMessage();
  if (state.mode === "newspaper") hideNewspaperResult();
  saveGame(); render();
}
function giveHint() {
  if (state.mode !== "assisted" || !state.selected || state.finished || state.lives <= 0) {
    if (!state.selected) $("selectionHint").textContent = "Choose an empty square before asking for a hint.";
    return;
  }
  const {r,c} = state.selected;
  if (isFixed(r,c)) return;
  state.board[r][c] = solution[r][c];
  delete state.notes[cellKey(r,c)];
  hideMessage();
  if (isSolved()) finishAssisted();
  saveGame(); render();
}
function toggleNotes() {
  if (state.finished || state.lives <= 0) return;
  state.notesMode = !state.notesMode;
  render(); saveGame();
}
function completeNewspaper() {
  if (state.mode !== "newspaper" || state.finished) return;
  const filled = state.board.flat().every(n => n !== 0);
  if (!filled) {
    showNewspaperResult("Puzzle not complete yet", "There are still empty squares. Continue playing, then submit again.");
    return;
  }
  if (!isSolved()) {
    showNewspaperResult("Not quite correct", "Your board does not match the completed solution yet. No individual mistakes are shown. Continue playing and submit again when ready.");
    return;
  }
  state.finished = true;
  stopTimer();
  recordGameFinished("win");
  const bestKey = `sudokuMasterStrick_newspaper_best_${state.boardSize || 9}x${state.boardSize || 9}_${state.difficulty}`;
  const previousBest = Number(localStorage.getItem(bestKey) || 0);
  const isNewBest = previousBest === 0 || state.seconds < previousBest;
  if (isNewBest) localStorage.setItem(bestKey, String(state.seconds));
  const best = Number(localStorage.getItem(bestKey) || state.seconds);
  showNewspaperResult("SUCCESS!", "Congratulations! You completed the Sudoku correctly.", true, [
    { label: "COMPLETION TIME", value: formatTime(state.seconds) },
    { label: "PERSONAL BEST", value: formatTime(best) },
    { label: "DIFFICULTY", value: state.difficulty },
    { label: "PUZZLE RATING", value: String(state.rating) },
    { label: "BOARD SIZE", value: `${state.boardSize || 9} × ${state.boardSize || 9}` },
    { label: "MODE", value: "Newspaper" }
  ]);
  const reward = recordLevelCompletion();
  updateLevelResult(reward);
  saveGame();
}

$("difficultySelect").addEventListener("change", () => {
  selectedLevel = 0;
  renderLevelMap();
  renderDailyPanel();
});
$("boardSizeSelect").addEventListener("change", () => {
  const size = Number($("boardSizeSelect").value || 9);
  $("dailyDateText").textContent = `Today's ${size} × ${size} Sudoku challenge`;
});
$("dailyChallengeButton").addEventListener("click", startDailyChallenge);
$("resetStatsButton").addEventListener("click", resetStats);
$("startAssisted").addEventListener("click", () => startNewGame("assisted"));
$("startNewspaper").addEventListener("click", () => startNewGame("newspaper"));
$("homeButton").addEventListener("click", showHome);
$("backToHome").addEventListener("click", showHome);
$("themeButton").addEventListener("click", toggleTheme);
$("notesButton").addEventListener("click", toggleNotes);
$("eraseButton").addEventListener("click", eraseSelected);
$("hintButton").addEventListener("click", giveHint);
$("newGameButton").addEventListener("click", () => startNewGame(state.mode));
$("completeButton").addEventListener("click", completeNewspaper);
$("continueEditingButton").addEventListener("click", hideNewspaperResult);
document.querySelectorAll(".number-button").forEach(btn => btn.addEventListener("click", () => enterNumber(Number(btn.dataset.number))));

const savedTheme = localStorage.getItem("sudokuMasterStrick_theme") || "light";
setTheme(savedTheme);
loadLevelProgress();
loadDailyData();
loadStats();
renderLevelMap();
renderDailyPanel();
if (loadGame()) {
  selectedLevel = Number(state.level || 0);
  renderLevelMap();
  $("difficultySelect").value = state.difficulty || "Medium";
  $("boardSizeSelect").value = String(state.boardSize || 9);
  selectedLevel = Number(state.level || 0);
  renderLevelMap();
  const resume = document.createElement("button");
  resume.className = "resume-banner";
  resume.textContent = "▶ Resume your saved game";
  resume.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:10;border:0;border-radius:30px;background:#536df2;color:white;padding:13px 20px;font-weight:800;box-shadow:0 8px 24px #536df255;white-space:nowrap";
  resume.addEventListener("click", () => { resume.remove(); showGame(); });
  document.body.appendChild(resume);
}
