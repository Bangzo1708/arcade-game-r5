// Entity factories: every thing that moves on screen is a plain object made here, so
// the world file can stay about rules (spawning, collisions, scoring) instead of shapes.
import { CRYSTAL, SHIP, VIEW } from './config.js';

export function createShip() {
  return {
    x: VIEW.width / 2,
    y: VIEW.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up at the start
    radius: SHIP.radius,
    fireCooldown: 0,
    invulnerable: 0,
    thrusting: false,
  };
}

/** A crystal asteroid of `size` ('big' | 'medium' | 'small') at x,y drifting with vx,vy. */
export function createCrystal(size, x, y, vx, vy, rng) {
  const spec = CRYSTAL[size];
  return {
    kind: 'crystal',
    size,
    x,
    y,
    vx,
    vy,
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    value: spec.value,
    sides: spec.sides,
    color: spec.color,
    // A fixed random spin and facet seed per crystal: it tumbles the same way every frame.
    spin: rng.range(-1.2, 1.2),
    rotation: rng.range(0, Math.PI * 2),
    facet: rng.range(0.55, 0.85),
  };
}

/** Spawn a crystal just outside one edge of the arena, drifting inward. */
export function spawnEdgeCrystal(size, wave, rng) {
  const speed = CRYSTAL[size].speed * (1 + (wave - 1) * 0.12);
  const edge = rng.int(0, 3);
  const margin = 60;
  let x = 0;
  let y = 0;
  if (edge === 0) { x = rng.range(0, VIEW.width); y = -margin; }
  if (edge === 1) { x = VIEW.width + margin; y = rng.range(0, VIEW.height); }
  if (edge === 2) { x = rng.range(0, VIEW.width); y = VIEW.height + margin; }
  if (edge === 3) { x = -margin; y = rng.range(0, VIEW.height); }
  const toward = Math.atan2(VIEW.height / 2 - y, VIEW.width / 2 - x) + rng.range(-0.6, 0.6);
  return createCrystal(size, x, y, Math.cos(toward) * speed, Math.sin(toward) * speed, rng);
}

export function createBullet(ship) {
  const noseX = ship.x + Math.cos(ship.angle) * (ship.radius + 6);
  const noseY = ship.y + Math.sin(ship.angle) * (ship.radius + 6);
  return {
    kind: 'bullet',
    x: noseX,
    y: noseY,
    vx: Math.cos(ship.angle) * SHIP.bulletSpeed + ship.vx * 0.4,
    vy: Math.sin(ship.angle) * SHIP.bulletSpeed + ship.vy * 0.4,
    radius: SHIP.bulletRadius,
    life: SHIP.bulletLife,
  };
}

export function createShard(x, y, rng) {
  return {
    kind: 'shard',
    x,
    y,
    vx: rng.range(-40, 40),
    vy: rng.range(-40, 40),
    radius: 9,
    life: 6,
    pulse: rng.range(0, Math.PI * 2),
  };
}

export function createParticle(x, y, color, speed, life, size, rng) {
  const angle = rng.angle();
  const velocity = rng.range(speed * 0.3, speed);
  return {
    x,
    y,
    vx: Math.cos(angle) * velocity,
    vy: Math.sin(angle) * velocity,
    color,
    life,
    maxLife: life,
    size,
  };
}

/** A short burst of coloured sparks at x,y. */
export function burst(particles, x, y, color, count, speed, rng) {
  for (let index = 0; index < count; index += 1) {
    particles.push(createParticle(x, y, color, speed, rng.range(0.3, 0.7), rng.range(1.5, 3.5), rng));
  }
}

/** Floating score text that rises and fades. */
export function createPopup(x, y, text, color) {
  return { x, y, text, color, life: 1.1, maxLife: 1.1 };
}
