// Keyboard + mouse input, kept apart from the game rules. The world only ever sees a
// plain object: { thrustX, thrustY, aimX, aimY, firing } in game coordinates.
const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, inside: false };
  const pressed = new Set(); // keys pressed since the last read, for one-shot actions
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function onKeyDown(event) {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const point = toGame(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    const point = toGame(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    mouse.inside = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Tell the input how the canvas is scaled on screen (letterboxed fit). */
    setTransform(nextScale, nextOffsetX, nextOffsetY) {
      scale = nextScale;
      offsetX = nextOffsetX;
      offsetY = nextOffsetY;
    },
    /** Was `code` pressed since the last read? Consumes it. */
    wasPressed(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    /** Did the mouse click since the last read? Consumes it. */
    wasClicked() {
      if (!mouse.down) return false;
      mouse.down = false;
      return true;
    },
    /** The movement + aim state the world steps with this frame. */
    read(ship) {
      let thrustX = 0;
      let thrustY = 0;
      for (const code of keys) {
        const direction = MOVE_KEYS[code];
        if (direction) {
          thrustX += direction[0];
          thrustY += direction[1];
        }
      }
      const length = Math.hypot(thrustX, thrustY) || 1;
      const aimX = mouse.inside ? mouse.x : ship.x + Math.cos(ship.angle) * 100;
      const aimY = mouse.inside ? mouse.y : ship.y + Math.sin(ship.angle) * 100;
      return {
        thrustX: thrustX / length,
        thrustY: thrustY / length,
        aimX,
        aimY,
        firing: mouse.down || keys.has('Space'),
      };
    },
  };
}
