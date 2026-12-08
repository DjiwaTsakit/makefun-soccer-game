// Keyboard and mouse input, read fresh every frame. The controlled player
// moves with WASD or the arrow keys; holding the left mouse button steers
// the player toward the pointer instead. Actions are edges, not levels, so
// one key press is one pass, one tackle, one shot.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_SWITCH = 'switch';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const released = new Set();
  const pointer = { x: 0, y: 0, down: false, clicked: false, rightClicked: false };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    released.add(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pointer.down = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    if (event.button === 0) {
      pointer.down = true;
      pointer.clicked = true;
    }
    if (event.button === 2) pointer.rightClicked = true;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) pointer.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function consume(code) {
    if (pressed.has(code)) {
      pressed.delete(code);
      return true;
    }
    return false;
  }

  function consumeRelease(code) {
    if (released.has(code)) {
      released.delete(code);
      return true;
    }
    return false;
  }

  return {
    // A unit move vector from the keys, or from the mouse while it is held.
    moveVector(player) {
      let x = 0;
      let y = 0;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (x === 0 && y === 0 && pointer.down && player) {
        const dx = pointer.x - player.x;
        const dy = pointer.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 12) {
          x = dx / dist;
          y = dy / dist;
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    shootHeld() {
      return held.has('KeyZ');
    },
    // Releasing Z fires the charged shot; right-click fires at full power.
    shootReleased() {
      return consumeRelease('KeyZ') || this.consumeRightClick();
    },
    passPressed() {
      return consume('KeyX') || this.consumeClick();
    },
    tacklePressed() {
      return consume('Space');
    },
    consumeClick() {
      if (pointer.clicked) {
        pointer.clicked = false;
        return true;
      }
      return false;
    },
    consumeRightClick() {
      if (pointer.rightClicked) {
        pointer.rightClicked = false;
        return true;
      }
      return false;
    },
    actionPressed(action) {
      if (action === ACTION_CONFIRM) return consume('Enter') || this.consumeClick();
      if (action === ACTION_PAUSE) return consume('KeyP') || consume('Escape');
      if (action === ACTION_RESTART) return consume('KeyR');
      if (action === ACTION_SWITCH) return consume('KeyQ') || consume('Tab');
      return false;
    },
    // Called once per frame by the loop: edges live for exactly one frame.
    endFrame() {
      pressed.clear();
      released.clear();
      pointer.clicked = false;
      pointer.rightClicked = false;
    },
    pointer,
    held,
  };
}
