// Tỷ lệ thời gian chuẩn: 16x9 (144 ô) = 600 giây (10 phút) => ~4.167 giây / ô
const BASE_16X9_TIME = 600;
const BASE_16X9_CELLS = 16 * 9;

const SIZE_CONFIG = {
  '6x8':   { rows: 6,  cols: 8,  cellSize: 74 },
  '8x12':  { rows: 8,  cols: 12, cellSize: 64 },
  '10x14': { rows: 10, cols: 14, cellSize: 56 },
  '16x9':  { rows: 9,  cols: 16, cellSize: 58 } // 9 hàng x 16 cột nằm ngang
};

const GAP = 3;
const STORAGE_KEY = 'pikachu_arcade_lb_v2';

// Các bộ chủ đề icon (mỗi bộ 36 phần tử để đáp ứng độ khó cao)
const THEMES = {
  pokemon: {
    type: 'image',
    items: [
      25, 1, 4, 7, 10, 13, 16, 19, 21, 23, 27, 29,
      32, 35, 37, 39, 41, 43, 46, 48, 50, 52, 54, 56,
      58, 60, 63, 66, 69, 72, 74, 77, 79, 81, 84, 86
    ]
  },
  animals: {
    type: 'emoji',
    items: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮',
      '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉', '🦇', '🐺',
      '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐢', '🐍', '🐙', '🐬'
    ]
  },
  fruits: {
    type: 'emoji',
    items: [
      '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑',
      '🥭', '🍍', '🥥', '🥝', '🍅', '🥑', '🍆', '🥔', '🥕', '🌽', '🌶️', '🫑',
      '🥒', '🥬', '🥦', '🧄', '🧅', '🍄', '🥜', '🌰', '🍞', '🥐', '🥨', '🧀'
    ]
  },
  magic: {
    type: 'emoji',
    items: [
      '⚡', '🔥', '💧', '❄️', '🌪️', '🌈', '☀️', '🌙', '⭐', '🌟', '💫', '✨',
      '🔮', '🪄', '🧿', '💎', '👑', '🏆', '🎯', '🎲', '♟️', '🎭', '🎨', '🎸',
      '🚀', '🛸', '🪐', '☄️', '⚓', '🧭', '⏳', '🔑', '🛡️', '⚔️', '🧪', '📜'
    ]
  }
};

const SHIFT_MODES = [
  { key: 'NONE',    label: 'Đứng yên' },
  { key: 'LEFT',    label: 'Dồn sang trái' },
  { key: 'RIGHT',   label: 'Dồn sang phải' },
  { key: 'DOWN',    label: 'Dồn xuống dưới' },
  { key: 'UP',      label: 'Dồn lên trên' },
  { key: 'INWARD',  label: 'Dồn vào giữa' },
  { key: 'OUTWARD', label: 'Tách ra hai bên' }
];

let rows = 9;
let cols = 16;
let cellSize = 58;
let totalTime = 600;
let timeLeft = 600;

let level = 1;
let score = 0;
let bestScore = 0;
let shufflesLeft = 10;
let hintsLeft = 3;

let grid = [];
let selectedCell = null;
let hintedPair = [];
let currentShift = SHIFT_MODES[0];
let timerInterval = null;
let toastTimeout = null;
let isProcessing = false;
let soundEnabled = true;
let audioCtx = null;

// DOM Elements
const boardEl = document.getElementById('board');
const canvas = document.getElementById('line-canvas');
const ctx = canvas.getContext('2d');

const levelValEl = document.getElementById('level-val');
const shuffleValEl = document.getElementById('shuffle-val');
const scoreValEl = document.getElementById('score-val');
const bestValEl = document.getElementById('best-val');
const modeInfoEl = document.getElementById('mode-info');
const toastEl = document.getElementById('toast');

const timeBar = document.getElementById('time-bar');
const timeText = document.getElementById('time-text');

const soundBtn = document.getElementById('sound-btn');
const soundIcon = document.getElementById('sound-icon');
const shuffleBtn = document.getElementById('shuffle-btn');
const hintBtn = document.getElementById('hint-btn');
const hintBadge = document.getElementById('hint-badge');
const themeSelect = document.getElementById('theme-select');
const sizeSelect = document.getElementById('size-select');
const restartBtn = document.getElementById('restart-btn');

const openLbBtn = document.getElementById('open-lb-btn');
const closeLbBtn = document.getElementById('close-lb-btn');
const lbModal = document.getElementById('lb-modal');
const lbListEl = document.getElementById('leaderboard-list');
const lbFilter = document.getElementById('lb-filter');
const clearLbBtn = document.getElementById('clear-lb-btn');

// --- ÂM THANH ---
function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', delay = 0) {
  if (!soundEnabled) return;
  const ctxA = getAudioContext();
  if (!ctxA) return;

  const start = ctxA.currentTime + delay;
  const osc = ctxA.createOscillator();
  const gain = ctxA.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.11, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(ctxA.destination);
  osc.start(start);
  osc.stop(start + duration);
}

const sfx = {
  select: () => playTone(640, 0.06, 'triangle'),
  match: () => {
    playTone(587.33, 0.08, 'sine', 0);
    playTone(880, 0.14, 'sine', 0.07);
  },
  error: () => playTone(200, 0.14, 'sawtooth'),
  shuffle: () => {
    playTone(420, 0.07, 'square', 0);
    playTone(560, 0.07, 'square', 0.06);
    playTone(700, 0.09, 'square', 0.12);
  },
  hint: () => {
    playTone(784, 0.08, 'sine', 0);
    playTone(1046.5, 0.12, 'sine', 0.08);
  },
  levelUp: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.13, 'triangle', i * 0.09));
  }
};

function showToast(msg, duration = 2000) {
  clearTimeout(toastTimeout);
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  toastTimeout = setTimeout(() => toastEl.classList.add('hidden'), duration);
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTimeMMSS(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// --- TÍNH THỜI GIAN & ĐỘ KHÓ THEO LEVEL VÔ HẠN ---
function computeLevelTime(r, c, lvl) {
  // Tỷ lệ gốc theo 16x9 = 600s
  const baseBySize = Math.round((r * c / BASE_16X9_CELLS) * BASE_16X9_TIME);
  // Mỗi level giảm nhẹ 3%, tối đa chỉ giảm tới 65% thời gian gốc (không giảm quá sâu)
  const decayFactor = Math.max(0.65, 1 - (lvl - 1) * 0.03);
  return Math.max(45, Math.round(baseBySize * decayFactor));
}

function getDistinctSpeciesCount(pairCount, lvl) {
  // Tăng nhanh số loại hình theo level để ít cặp trùng nhau, khó quét hơn
  const baseTypes = Math.min(24, pairCount);
  const growth = (lvl - 1) * 4;
  return Math.min(36, pairCount, baseTypes + growth);
}

// Tính khoảng cách Manhattan giữa 2 ô
function manhattanDist(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

function pickShiftModeForLevel(lvl) {
  if (lvl === 1) return SHIFT_MODES[0]; // Bàn 1 đứng yên làm quen
  // Từ bàn 2 trở đi xoay vòng hoặc ngẫu nhiên các hướng dồn khó hơn
  const movingModes = SHIFT_MODES.slice(1);
  return movingModes[(lvl - 2) % movingModes.length];
}

// --- BẢNG XẾP HẠNG ---
function loadLeaderboard() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function syncBestScore() {
  const records = loadLeaderboard();
  const topSaved = records.length > 0 ? records[0].score : 0;
  bestScore = Math.max(bestScore, score, topSaved);
  bestValEl.textContent = bestScore;
}

function recordScoreToLeaderboard(reason) {
  if (score <= 0) return;
  const input = prompt(
    `${reason}! Bạn đạt ${score} điểm (Bàn ${level} • Cỡ ${sizeSelect.value}). Nhập tên lưu BXH:`,
    'Người chơi'
  );
  if (input === null) return;

  const name = input.trim().slice(0, 18) || 'Người chơi';
  const records = loadLeaderboard();
  records.push({
    name,
    score,
    level,
    size: sizeSelect.value,
    date: new Date().toLocaleDateString('vi-VN')
  });
  records.sort((a, b) => b.score - a.score || b.level - a.level);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 30)));
  syncBestScore();
  renderLeaderboard();
}

function renderLeaderboard() {
  const filter = lbFilter.value;
  const list = loadLeaderboard().filter(x => filter === 'ALL' || x.size === filter);
  lbListEl.innerHTML = '';

  if (list.length === 0) {
    lbListEl.innerHTML = '<li class="lb-empty">Chưa có thành tích nào được lưu.</li>';
    return;
  }

  list.slice(0, 10).forEach((item, idx) => {
    const li = document.createElement('li');
    li.className = 'lb-item';
    li.innerHTML = `
      <div class="lb-left">
        <span class="lb-name">#${idx + 1} ${item.name.replace(/[<>&"]/g, '')}</span>
        <span class="lb-meta">Bàn ${item.level} • ${item.size} • ${item.date}</span>
      </div>
      <span class="lb-score">${item.score}</span>
    `;
    lbListEl.appendChild(li);
  });
}

// --- KHỞI TẠO GAME & QUA BÀN ---
function startNewGame() {
  level = 1;
  score = 0;
  shufflesLeft = 10;
  hintsLeft = 3;
  startLevel(level);
}

function startLevel(targetLevel) {
  clearInterval(timerInterval);
  level = targetLevel;

  const cfg = SIZE_CONFIG[sizeSelect.value] || SIZE_CONFIG['16x9'];
  rows = cfg.rows;
  cols = cfg.cols;
  cellSize = cfg.cellSize;

  totalTime = computeLevelTime(rows, cols, level);
  timeLeft = totalTime;

  selectedCell = null;
  hintedPair = [];
  isProcessing = false;
  currentShift = pickShiftModeForLevel(level);

  generateGrid();
  ensurePlayableBoard();
  renderBoard();
  setupCanvas();
  updateHUD();
  startTimer();
}

// Tạo lưới với độ khó: đẩy các cặp giống nhau ra xa và hạn chế nằm kề/cùng trục dễ nối
function generateGrid() {
  const playableCount = rows * cols;
  const pairCount = Math.floor(playableCount / 2);
  const distinctCount = getDistinctSpeciesCount(pairCount, level);

  // Khoảng cách tối thiểu tăng dần theo level (nhưng không vượt quá kích thước bàn)
  const maxPossibleDist = rows + cols;
  const minDesiredDist = Math.min(
    Math.floor(maxPossibleDist * 0.65),
    4 + Math.min(level, 10) * 2
  );

  // Danh sách toàn bộ ô chơi hợp lệ (1..rows, 1..cols)
  const allCoords = [];
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      allCoords.push({ r, c });
    }
  }

  // Tạo danh sách các cặp icon cần đặt
  const indices = shuffleArray([...Array(36).keys()]).slice(0, distinctCount);
  const pairs = [];
  for (let i = 0; i < pairCount; i++) {
    const iconIdx = indices[i % indices.length];
    pairs.push(iconIdx, iconIdx);
  }
  shuffleArray(pairs);

  // Thử xếp nhiều lần để chọn cấu hình có điểm "khó tìm" cao nhất
  let bestGrid = null;
  let bestDifficultyScore = -Infinity;

  const attempts = 25;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const candidate = Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(null));
    const available = shuffleArray([...allCoords]);
    let difficultyScore = 0;

    for (let i = 0; i < pairs.length; i += 2) {
      const iconA = pairs[i];
      const iconB = pairs[i + 1];

      if (available.length < 2) break;

      const posA = available.pop();

      // Tìm vị trí cho posB sao cho xa posA và không nằm kề ngay cạnh
      let bestIdx = -1;
      let bestPairScore = -Infinity;

      // Xét tối đa 60 ô trống ngẫu nhiên để chạy nhanh kể cả trên bàn 16x9 (144 ô)
      const sampleLimit = Math.min(available.length, 60);
      for (let k = 0; k < sampleLimit; k++) {
        const randIdx = Math.floor(Math.random() * available.length);
        const candPos = available[randIdx];
        const dist = manhattanDist(posA, candPos);
        const isAdjacent = dist === 1;
        const sameRowOrCol = candPos.r === posA.r || candPos.c === posA.c;

        // Phạt nặng nếu nằm kề nhau (dist === 1), phạt nhẹ nếu cùng hàng/cột
        let s = dist * 10;
        if (dist >= minDesiredDist) s += 35;
        if (isAdjacent) s -= 120;
        if (sameRowOrCol && level >= 2) s -= 15;

        if (s > bestPairScore) {
          bestPairScore = s;
          bestIdx = randIdx;
        }
      }

      const posB = available.splice(bestIdx, 1)[0];
      candidate[posA.r][posA.c] = iconA;
      candidate[posB.r][posB.c] = iconB;
      difficultyScore += bestPairScore;
    }

    // Nếu bàn cờ lẻ ô (hiếm), đặt nốt ô còn lại
    if (available.length === 1 && pairs.length % 2 !== 0) {
      const lastPos = available.pop();
      candidate[lastPos.r][lastPos.c] = pairs[pairs.length - 1];
    }

    if (difficultyScore > bestDifficultyScore) {
      bestDifficultyScore = difficultyScore;
      bestGrid = candidate;
    }
  }

  grid = bestGrid;
}

function renderBoard() {
  const theme = THEMES[themeSelect.value] || THEMES.pokemon;
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${cols + 2}, ${cellSize}px)`;

  for (let r = 0; r < rows + 2; r++) {
    for (let c = 0; c < cols + 2; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.style.width = `${cellSize}px`;
      cell.style.height = `${cellSize}px`;
      cell.dataset.r = r;
      cell.dataset.c = c;

      const iconIdx = grid[r][c];
      if (iconIdx === null) {
        cell.classList.add('empty');
      } else {
        if (hintedPair.some(p => p.r === r && p.c === c)) {
          cell.classList.add('hinted');
        }

        if (theme.type === 'image') {
          const pokeId = theme.items[iconIdx % theme.items.length];
          const img = document.createElement('img');
          img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokeId}.png`;
          img.alt = `Pokemon ${pokeId}`;
          img.onerror = () => {
            img.onerror = null;
            img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokeId}.png`;
          };
          cell.appendChild(img);
        } else {
          const span = document.createElement('span');
          span.className = 'emoji-tile';
          span.style.fontSize = `${Math.round(cellSize * 0.62)}px`;
          span.textContent = theme.items[iconIdx % theme.items.length];
          cell.appendChild(span);
        }

        cell.addEventListener('click', () => handleCellClick(r, c, cell));
      }
      boardEl.appendChild(cell);
    }
  }
}

function setupCanvas() {
  canvas.width = (cols + 2) * cellSize + (cols + 1) * GAP;
  canvas.height = (rows + 2) * cellSize + (rows + 1) * GAP;
}

// --- XỬ LÝ CHỌN & NỐI ---
function handleCellClick(r, c, cellEl) {
  if (isProcessing || grid[r][c] === null) return;

  if (selectedCell && selectedCell.r === r && selectedCell.c === c) {
    cellEl.classList.remove('selected');
    selectedCell = null;
    return;
  }

  if (!selectedCell) {
    sfx.select();
    selectedCell = { r, c, el: cellEl };
    cellEl.classList.add('selected');
    return;
  }

  if (grid[selectedCell.r][selectedCell.c] === grid[r][c]) {
    const path = findPath(selectedCell, { r, c });
    if (path) {
      isProcessing = true;
      hintedPair = [];
      cellEl.classList.add('selected');
      sfx.match();
      drawPath(path);

      setTimeout(() => {
        grid[selectedCell.r][selectedCell.c] = null;
        grid[r][c] = null;
        selectedCell = null;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        applyShiftMode(currentShift.key);
        renderBoard();

        // Điểm tăng thêm một chút theo cấp độ bàn
        score += 10 + (level - 1) * 2;
        isProcessing = false;
        updateHUD();

        if (!hasRemainingTiles()) {
          handleLevelClear();
          return;
        }

        if (!findFirstValidPair()) {
          autoShuffleBoard();
        }
      }, 220);
      return;
    }
  }

  sfx.error();
  selectedCell.el.classList.remove('selected');
  selectedCell = { r, c, el: cellEl };
  cellEl.classList.add('selected');
}

function handleLevelClear() {
  clearInterval(timerInterval);
  sfx.levelUp();
  const timeBonus = Math.round(timeLeft * 1.5);
  score += timeBonus;
  shufflesLeft += 1; // Thưởng thêm 1 lượt đổi vị trí khi qua bàn
  hintsLeft += 1;    // Thưởng thêm 1 gợi ý
  updateHUD();

  showToast(`🎉 Qua Bàn ${level}! +${timeBonus} điểm thưởng thời gian`, 2200);
  setTimeout(() => {
    startLevel(level + 1);
  }, 1300);
}

// --- DỒN Ô THEO CƠ CHẾ CỦA BÀN ---
function applyShiftMode(mode) {
  if (mode === 'NONE') return;

  if (mode === 'LEFT') {
    for (let r = 1; r <= rows; r++) {
      const list = [];
      for (let c = 1; c <= cols; c++) if (grid[r][c] !== null) list.push(grid[r][c]);
      for (let c = 1; c <= cols; c++) grid[r][c] = list[c - 1] ?? null;
    }
  }

  if (mode === 'RIGHT') {
    for (let r = 1; r <= rows; r++) {
      const list = [];
      for (let c = 1; c <= cols; c++) if (grid[r][c] !== null) list.push(grid[r][c]);
      for (let c = cols; c >= 1; c--) grid[r][c] = list.pop() ?? null;
    }
  }

  if (mode === 'DOWN') {
    for (let c = 1; c <= cols; c++) {
      const list = [];
      for (let r = 1; r <= rows; r++) if (grid[r][c] !== null) list.push(grid[r][c]);
      for (let r = rows; r >= 1; r--) grid[r][c] = list.pop() ?? null;
    }
  }

  if (mode === 'UP') {
    for (let c = 1; c <= cols; c++) {
      const list = [];
      for (let r = 1; r <= rows; r++) if (grid[r][c] !== null) list.push(grid[r][c]);
      for (let r = 1; r <= rows; r++) grid[r][c] = list[r - 1] ?? null;
    }
  }

  if (mode === 'INWARD') {
    const mid = Math.floor(cols / 2);
    for (let r = 1; r <= rows; r++) {
      const left = [];
      const right = [];
      for (let c = 1; c <= mid; c++) if (grid[r][c] !== null) left.push(grid[r][c]);
      for (let c = cols; c > mid; c--) if (grid[r][c] !== null) right.push(grid[r][c]);

      for (let c = 1; c <= cols; c++) grid[r][c] = null;
      for (let i = 0; i < left.length; i++) grid[r][mid - i] = left[left.length - 1 - i];
      for (let i = 0; i < right.length; i++) grid[r][mid + 1 + i] = right[right.length - 1 - i];
    }
  }

  if (mode === 'OUTWARD') {
    const mid = Math.floor(cols / 2);
    for (let r = 1; r <= rows; r++) {
      const left = [];
      const right = [];
      for (let c = 1; c <= mid; c++) if (grid[r][c] !== null) left.push(grid[r][c]);
      for (let c = mid + 1; c <= cols; c++) if (grid[r][c] !== null) right.push(grid[r][c]);

      for (let c = 1; c <= cols; c++) grid[r][c] = null;
      for (let i = 0; i < left.length; i++) grid[r][1 + i] = left[i];
      for (let i = 0; i < right.length; i++) grid[r][cols - i] = right[right.length - 1 - i];
    }
  }
}

// --- BFS TÌM ĐƯỜNG ---
function findPath(start, end) {
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const visited = Array.from({ length: rows + 2 }, () =>
    Array.from({ length: cols + 2 }, () => Array(4).fill(Infinity))
  );
  const queue = [];

  for (let d = 0; d < 4; d++) {
    visited[start.r][start.c][d] = 0;
    queue.push({ r: start.r, c: start.c, dir: d, turns: 0, path: [{ r: start.r, c: start.c }] });
  }

  while (queue.length > 0) {
    const curr = queue.shift();
    for (let d = 0; d < 4; d++) {
      if (
        (curr.dir === 0 && d === 1) || (curr.dir === 1 && d === 0) ||
        (curr.dir === 2 && d === 3) || (curr.dir === 3 && d === 2)
      ) continue;

      const nextTurns = curr.dir === d ? curr.turns : curr.turns + 1;
      if (nextTurns > 2) continue;

      const nr = curr.r + dirs[d][0];
      const nc = curr.c + dirs[d][1];
      if (nr < 0 || nr >= rows + 2 || nc < 0 || nc >= cols + 2) continue;

      if (nr === end.r && nc === end.c) {
        return [...curr.path, { r: nr, c: nc }];
      }

      if (grid[nr][nc] === null && visited[nr][nc][d] > nextTurns) {
        visited[nr][nc][d] = nextTurns;
        queue.push({
          r: nr,
          c: nc,
          dir: d,
          turns: nextTurns,
          path: [...curr.path, { r: nr, c: nc }]
        });
      }
    }
  }
  return null;
}

function drawPath(path) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#ff4757';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  path.forEach((pt, i) => {
    const x = pt.c * (cellSize + GAP) + cellSize / 2;
    const y = pt.r * (cellSize + GAP) + cellSize / 2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

// --- KIỂM TRA NƯỚC ĐI, GỢI Ý & ĐẢO BÀI ---
function hasRemainingTiles() {
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (grid[r][c] !== null) return true;
    }
  }
  return false;
}

function findFirstValidPair() {
  const byType = new Map();
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const val = grid[r][c];
      if (val !== null) {
        if (!byType.has(val)) byType.set(val, []);
        byType.get(val).push({ r, c });
      }
    }
  }

  for (const positions of byType.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        if (findPath(positions[i], positions[j])) {
          return [positions[i], positions[j]];
        }
      }
    }
  }
  return null;
}

function shuffleRemainingGrid() {
  const coords = [];
  const values = [];
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (grid[r][c] !== null) {
        coords.push({ r, c });
        values.push(grid[r][c]);
      }
    }
  }
  shuffleArray(values);
  coords.forEach((pt, i) => {
    grid[pt.r][pt.c] = values[i];
  });
}

function ensurePlayableBoard() {
  let guard = 0;
  while (hasRemainingTiles() && !findFirstValidPair() && guard < 40) {
    shuffleRemainingGrid();
    guard++;
  }
}

function autoShuffleBoard() {
  sfx.shuffle();
  showToast('Hết nước đi! Tự động đổi vị trí.');
  ensurePlayableBoard();
  selectedCell = null;
  hintedPair = [];
  renderBoard();
}

function manualShuffle() {
  if (shufflesLeft <= 0 || isProcessing) return;
  sfx.shuffle();
  shuffleRemainingGrid();
  ensurePlayableBoard();
  shufflesLeft--;
  selectedCell = null;
  hintedPair = [];
  updateHUD();
  renderBoard();
}

function triggerHint() {
  if (hintsLeft <= 0 || isProcessing) return;
  const pair = findFirstValidPair();
  if (!pair) return;

  sfx.hint();
  hintsLeft--;
  hintedPair = pair;
  updateHUD();
  renderBoard();
}

// --- THỜI GIAN & CẬP NHẬT GIAO DIỆN ---
function startTimer() {
  timerInterval = setInterval(() => {
    timeLeft = Math.max(0, timeLeft - 1);
    updateTimeBar();

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      isProcessing = true;
      sfx.error();
      setTimeout(() => {
        recordScoreToLeaderboard('Hết giờ');
        alert(`Hết giờ ở Bàn ${level}! Tổng điểm: ${score}`);
      }, 100);
    }
  }, 1000);
}

function updateTimeBar() {
  const pct = Math.max(0, (timeLeft / totalTime) * 100);
  timeBar.style.width = `${pct}%`;
  timeText.textContent = formatTimeMMSS(timeLeft);

  timeBar.classList.remove('warning', 'danger');
  if (pct <= 18) timeBar.classList.add('danger');
  else if (pct <= 40) timeBar.classList.add('warning');
}

function updateHUD() {
  syncBestScore();
  levelValEl.textContent = level;
  shuffleValEl.textContent = shufflesLeft;
  scoreValEl.textContent = score;
  hintBadge.textContent = hintsLeft;
  modeInfoEl.textContent = `Cơ chế: ${currentShift.label} • Cỡ ${sizeSelect.value}`;

  shuffleBtn.disabled = shufflesLeft <= 0;
  hintBtn.disabled = hintsLeft <= 0;
  soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
  updateTimeBar();
}

// --- SỰ KIỆN ---
shuffleBtn.addEventListener('click', manualShuffle);
hintBtn.addEventListener('click', triggerHint);
restartBtn.addEventListener('click', startNewGame);
sizeSelect.addEventListener('change', startNewGame);
themeSelect.addEventListener('change', () => {
  // Đổi chủ đề giữ nguyên ván đang chơi để đổi giao diện tức thì
  renderBoard();
});

soundBtn.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  if (soundEnabled) getAudioContext();
  updateHUD();
});

openLbBtn.addEventListener('click', () => {
  renderLeaderboard();
  lbModal.classList.remove('hidden');
});
closeLbBtn.addEventListener('click', () => lbModal.classList.add('hidden'));
lbModal.addEventListener('click', e => {
  if (e.target === lbModal) lbModal.classList.add('hidden');
});
lbFilter.addEventListener('change', renderLeaderboard);
clearLbBtn.addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEY);
  bestScore = score;
  updateHUD();
  renderLeaderboard();
});

syncBestScore();
startNewGame();