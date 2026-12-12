// Keyboard and mouse for Kartu Senja. Keyboard actions are a bitmask the
// main loop drains each frame; pointer positions are converted to field
// coordinates (the canvas scales the 1280x720 field to the window).
export const ACTION_CONFIRM = 1;
export const ACTION_END_TURN = 2;
export const ACTION_RESTART = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_SKIP = 32;

export function createInput(canvas) {
  let actions = 0;
  let click = null;
  let hover = null;
  const keys = new Set();

  function fieldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyE') actions |= ACTION_END_TURN;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'Backspace') actions |= ACTION_SKIP;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));

  canvas.addEventListener('pointerdown', (event) => {
    click = fieldPoint(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = fieldPoint(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    hoverPoint() {
      return hover;
    },
    /** Number keys 1-7 play that hand card; 0 selects none. */
    handKey() {
      for (let i = 1; i <= 7; i += 1) {
        if (keys.has(`Digit${i}`)) {
          keys.delete(`Digit${i}`);
          return i - 1;
        }
      }
      return -1;
    },
  };
}

/** True when a point sits inside a rectangle. */
export function hitRect(point, rect) {
  return (
    point !== null
    && point.x >= rect.x
    && point.x <= rect.x + rect.w
    && point.y >= rect.y
    && point.y <= rect.y + rect.h
  );
}
