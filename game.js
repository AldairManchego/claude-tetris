'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Retro palette; the other skins define theirs in SKINS
const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
];

const PIECES = [
  null,
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]],                               // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]],                  // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]],                  // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]],                  // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]],                  // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];
const MAX_START_LEVEL = 10;

const SKIN_KEY = 'tetris-skin';
const DEFAULT_SKIN = 'retro';

// 10×10 texture for the pixel skin: L = light, D = dark, . = base color
const PIXEL_TEXTURE = [
  'LLLLLLLLLD',
  'L........D',
  'L.LL...D.D',
  'L.L......D',
  'L....D...D',
  'L...D....D',
  'L......L.D',
  'L.D...LL.D',
  'L........D',
  'DDDDDDDDDD',
];

// Canvas side of each skin; the page side is the matching [data-skin] block in style.css.
// drawBlock receives pixel coordinates; the caller sets globalAlpha and restores the context.
const SKINS = {
  retro: {
    colors: COLORS,
    grid: '#22222e',
    ghostAlpha: 0.2,
    drawBlock(context, px, py, size, color) {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(px + 1, py + 1, size - 2, 4);
    },
  },
  neon: {
    colors: [null, '#00f0ff', '#fff200', '#d400ff', '#39ff14', '#ff1744', '#4d6bff', '#ff8c00'],
    grid: '#15152a',
    ghostAlpha: 0.35,
    drawBlock(context, px, py, size, color) {
      context.fillStyle = color + '40';
      context.fillRect(px + 3, py + 3, size - 6, size - 6);
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px + 4, py + 4, size - 8, size - 8);
    },
  },
  pastel: {
    colors: [null, '#8fd3e8', '#f5d76e', '#cfa5e6', '#98d8a8', '#f5a0a0', '#a0aef0', '#f9bc8a'],
    grid: '#eee3ee',
    ghostAlpha: 0.4,
    drawBlock(context, px, py, size, color) {
      context.fillStyle = color;
      fillRounded(context, px + 1, py + 1, size - 2, size - 2, 8);
      context.fillStyle = 'rgba(255,255,255,0.45)';
      fillRounded(context, px + 6, py + 5, size - 12, 5, 2.5);
    },
  },
  pixel: {
    colors: [null, '#29adff', '#ffcc27', '#a05090', '#00b543', '#e8304f', '#4a5fc1', '#f07818'],
    grid: '#2c3a5c',
    ghostAlpha: 0.3,
    drawBlock(context, px, py, size, color) {
      context.fillStyle = color;
      context.fillRect(px, py, size, size);
      const dot = size / PIXEL_TEXTURE.length;
      PIXEL_TEXTURE.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '.') continue;
          context.fillStyle = row[c] === 'L' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)';
          context.fillRect(px + c * dot, py + r * dot, dot, dot);
        }
      });
    },
  },
};

const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const MAX_NAME_LENGTH = 12; // must match maxlength of #record-name
const DEFAULT_NAME = 'Jugador';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const resumeBtn = document.getElementById('resume-btn');
const controlsBtn = document.getElementById('controls-btn');
const pauseControls = document.getElementById('pause-controls');
const startLevelSelect = document.getElementById('start-level');
const skinPicker = document.getElementById('skin-picker');
const recordsEl = document.getElementById('records');
const recordsBody = document.getElementById('records-body');
const recordsStats = document.getElementById('records-stats');
const recordForm = document.getElementById('record-form');
const recordMsg = document.getElementById('record-msg');
const recordName = document.getElementById('record-name');
const resetRecordsBtn = document.getElementById('reset-records-btn');

let board, current, next, score, lines, level, baseLevel, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, bestCombo; // consecutive line-clearing pieces: current streak and best of this game
let currentEntry;     // this game's entry in records.top, or null
let records = loadRecords(); // persists across games, so init() does not reset it

// Chosen in the pause menu for the next game, so init() must not reset it.
let startLevel = 1;

// Keys whose press started during play. Auto-repeat of any other key (e.g. one
// pressed while the menu was open) is ignored.
const gameKeys = new Set();

// True while the Space press that opened the pause menu is still held.
let pausedWithSpace = false;

// User preference, not game state: init() must not reset it
let skin = SKINS[DEFAULT_SKIN];

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  combo = cleared ? combo + 1 : 0;
  bestCombo = Math.max(bestCombo, combo);
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = baseLevel + Math.floor(lines / 10);
    dropInterval = dropIntervalFor(level);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.save();
  context.globalAlpha = alpha ?? 1;
  skin.drawBlock(context, x * size, y * size, size, skin.colors[colorIndex]);
  context.restore();
}

function fillRounded(context, x, y, w, h, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.fill();
}

function drawGrid() {
  ctx.strokeStyle = skin.grid;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, skin.ghostAlpha);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function loadSkin() {
  try {
    return localStorage.getItem(SKIN_KEY);
  } catch {
    return null; // storage blocked or unavailable
  }
}

function saveSkin(name) {
  try {
    localStorage.setItem(SKIN_KEY, name);
  } catch {
    // the skin still applies for this session
  }
}

function applySkin(name) {
  if (!Object.hasOwn(SKINS, name)) name = DEFAULT_SKIN;
  skin = SKINS[name];
  document.documentElement.dataset.skin = name;
  for (const btn of skinPicker.querySelectorAll('button'))
    btn.setAttribute('aria-pressed', String(btn.dataset.skinName === name));
  // the loop is stopped while paused or game over, and the preview is only drawn on spawn()
  if (current) {
    draw();
    drawNext();
  } else {
    // start screen: only the empty grid is visible
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
  }
}

function loadRecords() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(RECORDS_KEY));
  } catch { /* storage unavailable or corrupt: start empty */ }
  const count = v => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  const top = (Array.isArray(data?.top) ? data.top : [])
    .map(e => ({
      name: (typeof e?.name === 'string' && e.name.trim().slice(0, MAX_NAME_LENGTH)) || DEFAULT_NAME,
      score: count(e?.score),
    }))
    .filter(e => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RECORDS);
  return { top, bestCombo: count(data?.bestCombo), maxLines: count(data?.maxLines) };
}

function saveRecords() {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch { /* storage unavailable: records last until the page is closed */ }
}

// The entry is stored right away under a default name, so it survives closing the page.
function recordGame() {
  records.bestCombo = Math.max(records.bestCombo, bestCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  if (score > 0) {
    const entry = { name: DEFAULT_NAME, score };
    const rank = records.top.filter(e => e.score >= score).length;
    if (rank < MAX_RECORDS) {
      records.top.splice(rank, 0, entry);
      records.top.length = Math.min(records.top.length, MAX_RECORDS);
      currentEntry = entry;
      recordMsg.textContent = `¡Entras en el top ${MAX_RECORDS}! Puesto ${rank + 1}`;
    }
  }
  saveRecords();
}

function commitName() {
  if (!currentEntry || recordForm.hidden) return;
  currentEntry.name = recordName.value.trim() || DEFAULT_NAME;
  recordForm.hidden = true;
  saveRecords();
}

function renderRecords() {
  recordsBody.replaceChildren();
  records.top.forEach((entry, i) => {
    const row = recordsBody.insertRow();
    row.classList.toggle('current', entry === currentEntry);
    for (const text of [`${i + 1}.`, entry.name, entry.score.toLocaleString()])
      row.insertCell().textContent = text;
  });
  if (!records.top.length) {
    const cell = recordsBody.insertRow().insertCell();
    cell.className = 'records-empty';
    cell.textContent = 'Sin récords todavía';
  }
  recordsStats.textContent = `Mejor combo: ${records.bestCombo} · Máx. líneas: ${records.maxLines}`;
  recordsEl.hidden = false;
}

function resetRecords() {
  if (!confirm('¿Borrar todos los récords?')) return;
  records = { top: [], bestCombo: 0, maxLines: 0 };
  currentEntry = null;
  recordForm.hidden = true;
  saveRecords();
  renderRecords();
}

function showStart() {
  gameOver = true; // no game in progress: disables controls and pause
  overlayTitle.textContent = 'TETRIS';
  overlayScore.textContent = '';
  restartBtn.textContent = 'Jugar';
  renderRecords();
  overlay.classList.remove('hidden');
  restartBtn.focus();
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  recordGame();
  renderRecords();
  recordForm.hidden = !currentEntry;
  recordName.value = '';
  overlay.classList.remove('hidden', 'pause-menu');
  if (currentEntry) recordName.focus();
}

function showPauseMenu() {
  overlayTitle.textContent = 'PAUSA';
  overlayScore.textContent = '';
  startLevelSelect.value = startLevel;
  showControls(false);
  overlay.classList.add('pause-menu');
  overlay.classList.remove('hidden');
  resumeBtn.focus();
}

function hideOverlay() {
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  overlay.classList.add('hidden');
}

function showControls(visible) {
  pauseControls.hidden = !visible;
  controlsBtn.textContent = visible ? 'Ocultar controles' : 'Ver controles';
  controlsBtn.setAttribute('aria-expanded', visible);
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  gameKeys.clear();
  if (!paused) {
    hideOverlay();
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showPauseMenu();
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  if (!gameOver) animId = requestAnimationFrame(loop);
}

function init() {
  commitName(); // restarting without pressing "Guardar" keeps the typed name
  board = createBoard();
  score = 0;
  lines = 0;
  baseLevel = startLevel;
  level = baseLevel;
  combo = 0;
  bestCombo = 0;
  currentEntry = null;
  paused = false;
  gameOver = false;
  dropInterval = dropIntervalFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  gameKeys.clear();
  next = randomPiece();
  spawn();
  updateHUD();
  recordsEl.hidden = true; // the pause overlay does not show them
  restartBtn.textContent = 'Reiniciar';
  hideOverlay();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.target === recordName) {
    // a key still held from the game must not fill the name
    if (e.repeat && gameKeys.has(e.code)) e.preventDefault();
    return;
  }
  const menuOpen = paused || gameOver;
  if (e.code === 'KeyP') {
    if (!e.repeat) togglePause();
    return;
  }
  if (e.code === 'Space') {
    if (e.repeat) { e.preventDefault(); return; }
    pausedWithSpace = false;
    // Let a focused menu control handle Space natively.
    if (menuOpen && e.target.closest('button, select')) return;
    e.preventDefault();
    togglePause();
    pausedWithSpace = paused;
    return;
  }
  if (menuOpen) {
    if (e.key === 'Enter' && e.repeat) e.preventDefault();
    return;
  }
  if (!e.repeat) gameKeys.add(e.code);
  else if (!gameKeys.has(e.code)) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'KeyC':
      if (e.ctrlKey || e.metaKey) return; // copy shortcut
      e.preventDefault(); // game over focuses the name field, which must not receive this "c"
      hardDrop();
      break;
  }
  updateHUD();
});

document.addEventListener('keyup', e => {
  gameKeys.delete(e.code);
  // Releasing the Space that opened the menu must not click the focused button.
  if (e.code === 'Space' && pausedWithSpace) {
    e.preventDefault();
    pausedWithSpace = false;
  }
});

for (let lvl = 1; lvl <= MAX_START_LEVEL; lvl++) startLevelSelect.add(new Option(lvl, lvl));
pauseControls.append(document.querySelector('.panel .controls ul').cloneNode(true));

restartBtn.addEventListener('click', init);
resumeBtn.addEventListener('click', togglePause);
controlsBtn.addEventListener('click', () => showControls(pauseControls.hidden));
startLevelSelect.addEventListener('change', () => { startLevel = Number(startLevelSelect.value); });

// Keep focus off the picker so game keys never activate it
skinPicker.addEventListener('mousedown', e => e.preventDefault());
skinPicker.addEventListener('keyup', e => {
  // some browsers click a focused button on Space keyup even if keydown was prevented
  if (e.code === 'Space' && !paused && !gameOver) e.preventDefault();
});
skinPicker.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  applySkin(btn.dataset.skinName);
  saveSkin(btn.dataset.skinName);
  btn.blur();
});

resetRecordsBtn.addEventListener('click', resetRecords);
recordForm.addEventListener('submit', e => {
  e.preventDefault();
  commitName();
  renderRecords();
  restartBtn.focus();
});

applySkin(loadSkin()); // also draws the empty grid behind the start screen
showStart();
