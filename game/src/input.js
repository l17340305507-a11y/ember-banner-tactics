// Mouse and keyboard input: translates DOM events into board tiles and
// named commands for the controller in main.js.

import { COLS, ROWS, TILE } from './config.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return null;
  return [x, y];
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onHover(tile[0], tile[1]);
  });
  canvas.addEventListener('mouseleave', () => handlers.onHoverLeave());
  canvas.addEventListener('click', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onTile(tile[0], tile[1]);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    const lower = key.toLowerCase();
    if (key === 'Tab') { event.preventDefault(); handlers.onCommand('nextHero'); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); handlers.onCommand('confirm'); }
    else if (key === 'Escape') handlers.onCancel();
    else if (key === 'ArrowLeft' || lower === 'a') handlers.onCursor(-1, 0);
    else if (key === 'ArrowRight' || lower === 'd') handlers.onCursor(1, 0);
    else if (key === 'ArrowUp' || lower === 'w') handlers.onCursor(0, -1);
    else if (key === 'ArrowDown' || lower === 's') handlers.onCursor(0, 1);
    else if (lower === 'e') handlers.onCommand('endTurn');
    else if (lower === 't') handlers.onCommand('threat');
    else if (lower === 'h') handlers.onCommand('help');
    else if (lower === 'm') handlers.onCommand('sound');
    else if (lower === 'u') handlers.onCommand('undo');
    else if (key === '1') handlers.onCommand('attackMode');
    else if (key === '2') handlers.onCommand('skillMode');
    else if (key === '3') handlers.onCommand('wait');
  });
}

export function tileCenterPx(x, y) {
  return [x * TILE + TILE / 2, y * TILE + TILE / 2];
}
