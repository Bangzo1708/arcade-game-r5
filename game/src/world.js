// VOIDFORGE rules: the ship, the crystals, the waves, the combo and the score. This file
// knows nothing about the screen or the keyboard — it steps a plain state object forward
// in fixed seconds, so the same seed and the same inputs always replay the same game.
import { CRYSTAL, GAME, SHIP, VIEW } from './config.js';
import { burst, createBullet, createPopup, createShard, createShip, spawnEdgeCrystal } from './entities.js';
import { makeRng } from './random.js';

const NO_SFX = { shoot() {}, shatter() {}, pickup() {}, hit() {}, waveClear() {}, gameOver() {} };
const NO_INPUT = { thrustX: 0, thrustY: 0, aimX: VIEW.width / 2, aimY: 0, firing: false };

function makeStars(rng) {
  const stars = [];
  for (let index = 0; index < 110; index += 1) {
    stars.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      size: rng.range(0.6, 2.2),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  return stars;
}

function makeNebulae(rng) {
  return [
    { x: rng.range(80, 320), y: rng.range(60, 220), radius: rng.range(140, 220), color: 0 },
    { x: rng.range(600, 900), y: rng.range(80, 260), radius: rng.range(120, 200), color: 1 },
    { x: rng.range(300, 700), y: rng.range(380, 540), radius: rng.range(150, 230), color: 2 },
  ];
}

export function createWorld(seed) {
  const world = {
    rng: makeRng(seed),
    seed,
    time: 0,
    score: 0,
    best: 0,
    combo: 1,
    comboTimer: 0,
    lives: GAME.startLives,
    wave: 1,
    ship: createShip(),
    bullets: [],
    crystals: [],
    shards: [],
    particles: [],
    popups: [],
    stars: [],
    nebulae: [],
    spawnQueue: 0,
    spawnedThisWave: 0, // queue + surge spawns so far: caps the surge, so a wave can end
    spawnTimer: 0,
    surgeTimer: GAME.surgeIntervalSeconds,
    waveState: 'fighting', // 'fighting' | 'clearing'
    clearTimer: 0,
    banner: null, // { text, sub, timer }
    over: false,
    attract: false, // title-screen background: the ship cannot die
    stats: { shots: 0, hits: 0, kills: 0, shards: 0 },
  };
  resetWorld(world, seed);
  return world;
}

export function resetWorld(world, seed) {
  world.rng = makeRng(seed);
  world.seed = seed;
  world.time = 0;
  world.score = 0;
  world.combo = 1;
  world.comboTimer = 0;
  world.lives = GAME.startLives;
  world.wave = 1;
  world.ship = createShip();
  world.bullets = [];
  world.crystals = [];
  world.shards = [];
  world.particles = [];
  world.popups = [];
  world.stars = makeStars(world.rng);
  world.nebulae = makeNebulae(world.rng);
  world.spawnQueue = 0;
  world.spawnedThisWave = 0;
  world.spawnTimer = 0;
  world.surgeTimer = GAME.surgeIntervalSeconds;
  world.waveState = 'fighting';
  world.clearTimer = 0;
  world.banner = { text: 'WAVE 1', sub: 'SHATTER EVERY CRYSTAL', timer: 2.0 };
  world.over = false;
  world.attract = false;
  world.stats = { shots: 0, hits: 0, kills: 0, shards: 0 };
  startWave(world, 1);
}

/** Queue the crystals of wave `n`: more of them, and medium ones join from wave 3. */
export function startWave(world, n) {
  world.wave = n;
  world.spawnQueue = 4 + n * 2;
  world.spawnedThisWave = 0;
  world.spawnTimer = 0.3;
  world.surgeTimer = GAME.surgeIntervalSeconds;
  world.waveState = 'fighting';
}

function addScore(world, value, x, y, label) {
  const gained = value * world.combo;
  world.score += gained;
  world.popups.push(createPopup(x, y, `+${gained}${label ? ` ${label}` : ''}`, '#ffd23e'));
  return gained;
}

function destroyCrystal(world, crystal, sfx) {
  const index = world.crystals.indexOf(crystal);
  if (index === -1) return;
  world.crystals.splice(index, 1);
  world.stats.kills += 1;
  // Combo: a kill inside the window raises it, otherwise it restarts at x1.
  world.combo = world.comboTimer > 0 ? Math.min(world.combo + 1, GAME.maxCombo) : 1;
  world.comboTimer = GAME.comboWindowSeconds;
  addScore(world, crystal.value, crystal.x, crystal.y, world.combo > 1 ? `x${world.combo}` : '');
  burst(world.particles, crystal.x, crystal.y, crystal.color, crystal.size === 'big' ? 22 : 14, 260, world.rng);
  sfx.shatter(crystal.size);
  if (crystal.size === 'big' || crystal.size === 'medium') {
    const childSize = crystal.size === 'big' ? 'medium' : 'small';
    for (let count = 0; count < 2; count += 1) {
      const angle = world.rng.angle();
      const speed = CRYSTAL[childSize].speed * (1 + (world.wave - 1) * GAME.speedGrowthPerWave);
      const child = spawnEdgeCrystal(childSize, world.wave, world.rng);
      child.x = crystal.x + Math.cos(angle) * (crystal.radius * 0.5);
      child.y = crystal.y + Math.sin(angle) * (crystal.radius * 0.5);
      child.vx = Math.cos(angle) * speed + crystal.vx * 0.3;
      child.vy = Math.sin(angle) * speed + crystal.vy * 0.3;
      world.crystals.push(child);
    }
  } else if (world.rng.chance(GAME.shardChance)) {
    world.shards.push(createShard(crystal.x, crystal.y, world.rng));
  }
}

function shipHit(world, crystal, sfx) {
  const index = world.crystals.indexOf(crystal);
  if (index !== -1) {
    world.crystals.splice(index, 1);
    burst(world.particles, crystal.x, crystal.y, crystal.color, 18, 300, world.rng);
  }
  world.lives -= 1;
  world.combo = 1;
  world.comboTimer = 0;
  const ship = world.ship;
  burst(world.particles, ship.x, ship.y, '#eaf6ff', 30, 340, world.rng);
  burst(world.particles, ship.x, ship.y, '#ff4d6d', 20, 260, world.rng);
  sfx.hit();
  if (world.lives <= 0) {
    world.over = true;
    world.best = Math.max(world.best, world.score);
    sfx.gameOver();
    return;
  }
  // Clear the ring around the ship so the player can see why they died and gets a
  // fair restart: nearby crystals vaporise, the ship blinks safe for two seconds.
  for (let index = world.crystals.length - 1; index >= 0; index -= 1) {
    const other = world.crystals[index];
    const distance = Math.hypot(other.x - ship.x, other.y - ship.y);
    if (distance < SHIP.respawnClearRadius + other.radius) {
      burst(world.particles, other.x, other.y, other.color, 10, 220, world.rng);
      world.crystals.splice(index, 1);
    }
  }
  ship.vx = -ship.vx * 0.5;
  ship.vy = -ship.vy * 0.5;
  ship.invulnerable = SHIP.invulnerableSeconds;
}

function stepShip(world, dt, input, sfx) {
  const ship = world.ship;
  ship.angle = Math.atan2(input.aimY - ship.y, input.aimX - ship.x);
  ship.thrusting = input.thrustX !== 0 || input.thrustY !== 0;
  if (ship.thrusting) {
    ship.vx += input.thrustX * SHIP.thrust * dt;
    ship.vy += input.thrustY * SHIP.thrust * dt;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft walls: the arena holds the ship, bouncing it back gently.
  if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > VIEW.width - ship.radius) { ship.x = VIEW.width - ship.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > VIEW.height - ship.radius) { ship.y = VIEW.height - ship.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  ship.fireCooldown -= dt;
  if (input.firing && ship.fireCooldown <= 0 && !world.over) {
    world.bullets.push(createBullet(ship));
    world.stats.shots += 1;
    ship.fireCooldown = SHIP.fireInterval;
    sfx.shoot();
  }
}

function stepBullets(world, dt) {
  for (let index = world.bullets.length - 1; index >= 0; index -= 1) {
    const bullet = world.bullets[index];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0 || bullet.x < -20 || bullet.x > VIEW.width + 20 || bullet.y < -20 || bullet.y > VIEW.height + 20) {
      world.bullets.splice(index, 1);
    }
  }
}

function stepCrystals(world, dt) {
  const margin = 70;
  for (const crystal of world.crystals) {
    crystal.x += crystal.vx * dt;
    crystal.y += crystal.vy * dt;
    crystal.rotation += crystal.spin * dt;
    // Drift through the far edge and come back the other side: the field never empties.
    if (crystal.x < -margin) crystal.x = VIEW.width + margin;
    if (crystal.x > VIEW.width + margin) crystal.x = -margin;
    if (crystal.y < -margin) crystal.y = VIEW.height + margin;
    if (crystal.y > VIEW.height + margin) crystal.y = -margin;
  }
}

function stepShards(world, dt, sfx) {
  const ship = world.ship;
  for (let index = world.shards.length - 1; index >= 0; index -= 1) {
    const shard = world.shards[index];
    shard.life -= dt;
    shard.pulse += dt * 6;
    const dx = ship.x - shard.x;
    const dy = ship.y - shard.y;
    const distance = Math.hypot(dx, dy);
    if (distance < GAME.shardMagnetRadius && !world.over) {
      shard.vx += (dx / distance) * 520 * dt;
      shard.vy += (dy / distance) * 520 * dt;
    }
    shard.x += shard.vx * dt;
    shard.y += shard.vy * dt;
    if (distance < ship.radius + shard.radius + 4 && !world.over) {
      world.stats.shards += 1;
      addScore(world, GAME.shardValue, shard.x, shard.y, 'SHARD');
      burst(world.particles, shard.x, shard.y, '#37e6ff', 8, 180, world.rng);
      sfx.pickup();
      world.shards.splice(index, 1);
    } else if (shard.life <= 0) {
      world.shards.splice(index, 1);
    }
  }
}

function stepParticles(world, dt) {
  for (let index = world.particles.length - 1; index >= 0; index -= 1) {
    const particle = world.particles[index];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 1 - 1.6 * dt;
    particle.vy *= 1 - 1.6 * dt;
    particle.life -= dt;
    if (particle.life <= 0) world.particles.splice(index, 1);
  }
  for (let index = world.popups.length - 1; index >= 0; index -= 1) {
    const popup = world.popups[index];
    popup.y -= 34 * dt;
    popup.life -= dt;
    if (popup.life <= 0) world.popups.splice(index, 1);
  }
}

function collideBullets(world, sfx) {
  for (let bulletIndex = world.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
    const bullet = world.bullets[bulletIndex];
    for (let crystalIndex = 0; crystalIndex < world.crystals.length; crystalIndex += 1) {
      const crystal = world.crystals[crystalIndex];
      const dx = crystal.x - bullet.x;
      const dy = crystal.y - bullet.y;
      const reach = crystal.radius + bullet.radius;
      if (dx * dx + dy * dy < reach * reach) {
        world.bullets.splice(bulletIndex, 1);
        world.stats.hits += 1;
        crystal.hp -= 1;
        burst(world.particles, bullet.x, bullet.y, '#ffe9a8', 5, 160, world.rng);
        if (crystal.hp <= 0) destroyCrystal(world, crystal, sfx);
        break;
      }
    }
  }
}

function collideShip(world, sfx) {
  if (world.attract || world.over || world.ship.invulnerable > 0) return;
  const ship = world.ship;
  for (let index = 0; index < world.crystals.length; index += 1) {
    const crystal = world.crystals[index];
    const dx = crystal.x - ship.x;
    const dy = crystal.y - ship.y;
    const reach = crystal.radius + ship.radius - 4;
    if (dx * dx + dy * dy < reach * reach) {
      shipHit(world, crystal, sfx);
      return;
    }
  }
}

function stepSpawning(world, dt) {
  if (world.waveState !== 'fighting' || world.over) return;
  if (world.spawnQueue > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = Math.max(0.22, GAME.spawnIntervalSeconds - world.wave * 0.03);
      const size = world.wave >= 3 && world.rng.chance(0.25) ? 'medium' : 'big';
      world.crystals.push(spawnEdgeCrystal(size, world.wave, world.rng));
      world.spawnQueue -= 1;
      world.spawnedThisWave += 1;
    }
    return;
  }
  // The wave's opening queue is spent: keep the pressure up with small surges, but
  // only up to the wave's extra budget — otherwise the wave could never be cleared.
  world.surgeTimer -= dt;
  if (world.surgeTimer <= 0 && world.crystals.length < GAME.maxCrystalsOnScreen) {
    const budget = 4 + world.wave * 2 + GAME.surgeExtraPerWave;
    if (world.spawnedThisWave >= budget) return;
    world.surgeTimer = GAME.surgeIntervalSeconds;
    for (let count = 0; count < 2 && world.spawnedThisWave < budget; count += 1) {
      const size = world.wave >= 2 && world.rng.chance(0.4) ? 'medium' : 'big';
      world.crystals.push(spawnEdgeCrystal(size, world.wave, world.rng));
      world.spawnedThisWave += 1;
    }
  }
}

function stepWaveClear(world, dt, sfx) {
  if (world.waveState === 'fighting' && world.spawnQueue === 0 && world.crystals.length === 0 && !world.over) {
    const bonus = GAME.waveBonus * world.wave;
    world.score += bonus;
    // Every third wave cleared earns a ship back (up to the starting three): surviving
    // deep into the storm is rewarded, not just scored.
    let extra = '';
    if (world.wave % 3 === 0 && world.lives < GAME.startLives) {
      world.lives += 1;
      extra = '  •  +1 SHIP';
    }
    world.banner = { text: `WAVE ${world.wave} CLEAR`, sub: `BONUS +${bonus}${extra}`, timer: 2.0 };
    sfx.waveClear();
    world.waveState = 'clearing';
    world.clearTimer = 2.0;
  }
  if (world.waveState === 'clearing') {
    world.clearTimer -= dt;
    if (world.clearTimer <= 0) {
      const next = world.wave + 1;
      world.banner = { text: `WAVE ${next}`, sub: 'SHATTER EVERY CRYSTAL', timer: 2.0 };
      startWave(world, next);
    }
  }
  if (world.banner !== null) {
    world.banner.timer -= dt;
    if (world.banner.timer <= 0) world.banner = null;
  }
}

/** Advance the world `dt` seconds with the given input. `sfx` may be NO_SFX in tests. */
export function stepWorld(world, dt, input = NO_INPUT, sfx = NO_SFX) {
  if (world.over) {
    stepParticles(world, dt);
    return;
  }
  world.time += dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 1;
  }
  stepShip(world, dt, input, sfx);
  stepBullets(world, dt);
  stepCrystals(world, dt);
  stepShards(world, dt, sfx);
  stepParticles(world, dt);
  collideBullets(world, sfx);
  collideShip(world, sfx);
  stepSpawning(world, dt);
  stepWaveClear(world, dt, sfx);
}
