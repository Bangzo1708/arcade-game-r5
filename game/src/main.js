// VOIDFORGE bootstrap: canvas setup, the fixed-step game loop, the title → play →
// game-over screens, and the ?shot= mode that stages one deterministic frame for a
// screenshot instead of running the live game.
import { VIEW } from './config.js';
import { createInput } from './input.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { render, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playGameOver, playHit, playPickup, playShatter, playShoot, playWaveClear, toggleMute, unlockAudio } from './audio.js';

const STEP = 1 / 60;
const BEST_KEY = 'voidforge-best-score';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Best score is a nicety; a browser that refuses storage still plays fine.
  }
}

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  const width = Math.floor(VIEW.width * scale);
  const height = Math.floor(VIEW.height * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  return { scale, offsetX: (window.innerWidth - width) / 2, offsetY: (window.innerHeight - height) / 2 };
}

function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seed = Number(params.get('seed')) || 7;
  const world = createWorld(seed);
  world.best = loadBest();

  // Fit the canvas to the window before anything draws — including the one-frame
  // screenshot mode below, which returns before the live game's resize hookup.
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));

  const sfx = {
    shoot: playShoot,
    shatter: playShatter,
    pickup: playPickup,
    hit: playHit,
    waveClear: playWaveClear,
    gameOver: playGameOver,
  };

  // ---- screenshot mode: stage one deterministic frame and hold it ----
  if (shotName !== null) {
    const staged = stageShot(shotName, world, seed);
    world.best = Math.max(world.best, world.score);
    render(ctx, world, staged.screen);
    document.getElementById('status').textContent = `VOIDFORGE screenshot scene: ${shotName}. Score ${world.score}, wave ${world.wave}.`;
    return;
  }

  // ---- live game ----
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let paused = false;
  let accumulator = 0;
  let lastTime = performance.now();

  function startGame() {
    unlockAudio();
    resetWorld(world, (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    world.best = loadBest();
    screen = SCREEN_PLAY;
    paused = false;
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score > loadBest()) saveBest(world.score);
    world.best = Math.max(world.best, world.score);
  }

  // The early listener above only fits the canvas; this one also re-aims the mouse
  // mapping after a resize, so clicks keep landing where the ship is drawn.
  window.addEventListener('resize', () => {
    const fit = fitCanvas(canvas);
    input.setTransform(fit.scale, fit.offsetX, fit.offsetY);
  });
  const fit = fitCanvas(canvas);
  input.setTransform(fit.scale, fit.offsetX, fit.offsetY);

  // The title screen plays behind a living field: step it gently with no pilot.
  world.attract = true;
  for (let index = 0; index < 3 * 60; index += 1) {
    stepWorld(world, STEP, { thrustX: 0, thrustY: 0, aimX: world.ship.x, aimY: world.ship.y - 100, firing: false });
  }
  world.attract = false;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    if (input.wasPressed('KeyM')) {
      const muted = toggleMute();
      document.getElementById('status').textContent = muted ? 'Sound off.' : 'Sound on.';
    }

    if (screen === SCREEN_TITLE) {
      if (input.wasPressed('Enter') || input.wasPressed('Space') || input.wasClicked()) startGame();
      // Keep the backdrop alive while the player reads the title.
      world.attract = true;
      stepWorld(world, elapsed, { thrustX: 0, thrustY: 0, aimX: world.ship.x, aimY: world.ship.y - 100, firing: false });
      world.attract = false;
    } else if (screen === SCREEN_PLAY) {
      if (input.wasPressed('KeyP')) paused = !paused;
      if (!paused) {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          stepWorld(world, STEP, input.read(world.ship), sfx);
          accumulator -= STEP;
          if (world.over) {
            endGame();
            break;
          }
        }
      }
    } else if (screen === SCREEN_OVER) {
      // R restarts instantly — no menu, no waiting, straight back into the fight.
      if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.wasClicked()) startGame();
    }

    render(ctx, world, screen);
    if (paused && screen === SCREEN_PLAY) {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 10, 26, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#f2f6ff';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
      ctx.restore();
    }
    const status = screen === SCREEN_TITLE
      ? 'VOIDFORGE. Press Enter to start.'
      : screen === SCREEN_OVER
        ? `Game over. Final score ${world.score}. Press R to play again.`
        : `Score ${world.score}, wave ${world.wave}, ${world.lives} ships left.`;
    document.getElementById('status').textContent = status;
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main();
