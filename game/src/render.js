// Everything the player sees: the arena, the ship, the crystals, the HUD and the screens.
// Drawing reads the world only — it never changes it — so a screenshot is just one render
// call over a staged world.
import { COLORS, GAME, SHIP, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const NEBULA_COLORS = [COLORS.nebulaA, COLORS.nebulaB, COLORS.nebulaC];

function drawBackground(ctx, world) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const nebula of world.nebulae) {
    const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    gradient.addColorStop(0, NEBULA_COLORS[nebula.color]);
    gradient.addColorStop(1, 'rgba(7, 10, 26, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }
  for (const star of world.stars) {
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(world.time * 1.5 + star.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  // A faint arena frame so the playfield reads at a glance.
  ctx.strokeStyle = 'rgba(120, 160, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, VIEW.width - 12, VIEW.height - 12);
}

function drawCrystal(ctx, crystal) {
  ctx.save();
  ctx.translate(crystal.x, crystal.y);
  ctx.rotate(crystal.rotation);
  ctx.beginPath();
  for (let side = 0; side < crystal.sides; side += 1) {
    const angle = (side / crystal.sides) * Math.PI * 2;
    const radius = side % 2 === 0 ? crystal.radius : crystal.radius * crystal.facet;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (side === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = crystal.color;
  ctx.globalAlpha = 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = crystal.color;
  ctx.stroke();
  // Facet lines to the core: the crystal reads as a cut gem, not a flat polygon.
  ctx.beginPath();
  for (let side = 0; side < crystal.sides; side += 1) {
    const angle = (side / crystal.sides) * Math.PI * 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * crystal.radius * 0.72, Math.sin(angle) * crystal.radius * 0.72);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, crystal.radius * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
  if (crystal.hp < crystal.maxHp) {
    // A cracked crystal shows its remaining hits as a small pip row above it.
    ctx.rotate(-crystal.rotation);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥'.repeat(crystal.hp), 0, -crystal.radius - 8);
  }
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  // Blink while invulnerable: the player can see exactly when they are safe.
  if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    // The flame flickers from the clock, never from Math.random, so a staged frame
    // renders identically every time it is taken.
    const flame = 16 + 7 * Math.abs(Math.sin(time * 31));
    ctx.beginPath();
    ctx.moveTo(-ship.radius + 2, 5);
    ctx.lineTo(-ship.radius - flame, 0);
    ctx.lineTo(-ship.radius + 2, -5);
    ctx.closePath();
    ctx.fillStyle = '#ff9d2e';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(ship.radius + 6, 0);
  ctx.lineTo(-ship.radius, 10);
  ctx.lineTo(-ship.radius + 5, 0);
  ctx.lineTo(-ship.radius, -10);
  ctx.closePath();
  ctx.fillStyle = COLORS.ship;
  ctx.shadowColor = COLORS.shipGlow;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(2, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.shipGlow;
  ctx.fill();
  ctx.restore();
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.fillStyle = COLORS.bullet;
  ctx.shadowColor = COLORS.bullet;
  ctx.shadowBlur = 10;
  for (const bullet of world.bullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShards(ctx, world) {
  for (const shard of world.shards) {
    const pulse = 0.7 + 0.3 * Math.sin(shard.pulse);
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.pulse * 0.4);
    ctx.globalAlpha = Math.min(1, shard.life) * pulse;
    ctx.fillStyle = '#37e6ff';
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.save();
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const popup of world.popups) {
    ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawLives(ctx, lives) {
  for (let index = 0; index < GAME.startLives; index += 1) {
    const x = VIEW.width - 30 - index * 30;
    const y = 34;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-8, 7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -7);
    ctx.closePath();
    ctx.fillStyle = index < lives ? COLORS.ship : 'rgba(150, 170, 210, 0.25)';
    ctx.fill();
    ctx.restore();
  }
}

/** The HUD: score dead centre on top, wave top-left, lives top-right, combo under score. */
function drawHud(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('S C O R E', VIEW.width / 2, 24);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(String(world.score), VIEW.width / 2, 58);
  if (world.combo > 1) {
    const width = 120;
    const ratio = world.comboTimer / GAME.comboWindowSeconds;
    ctx.fillStyle = 'rgba(255, 210, 62, 0.25)';
    ctx.fillRect(VIEW.width / 2 - width / 2, 66, width, 6);
    ctx.fillStyle = COLORS.accent;
    ctx.fillRect(VIEW.width / 2 - width / 2, 66, width * ratio, 6);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`COMBO x${world.combo}`, VIEW.width / 2, 90);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('W A V E', 22, 24);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(world.wave), 22, 56);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`CRYSTALS ${world.crystals.length + world.spawnQueue}`, 22, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('S H I P S', VIEW.width - 22, 24);
  drawLives(ctx, world.lives);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD / ARROWS move   •   MOUSE aim   •   CLICK / SPACE fire   •   P pause   •   M mute', VIEW.width / 2, VIEW.height - 14);
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.banner === null) return;
  const alpha = Math.min(1, world.banner.timer * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(world.banner.text, VIEW.width / 2, VIEW.height / 2 - 40);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(world.banner.sub, VIEW.width / 2, VIEW.height / 2 - 8);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 26, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#37e6ff';
  ctx.font = 'bold 72px sans-serif';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 26;
  ctx.fillText('VOIDFORGE', VIEW.width / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Shatter the crystal storm. Chain the combo. Forge your score.', VIEW.width / 2, 230);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px sans-serif';
  ctx.fillText('Big crystals split into smaller ones — the small ones pay 4x.', VIEW.width / 2, 288);
  ctx.fillText('Grab cyan shards for bonus points. One hit costs a ship — you have 3.', VIEW.width / 2, 312);
  ctx.fillText('WASD / ARROWS to fly  •  MOUSE to aim  •  CLICK or SPACE to fire', VIEW.width / 2, 352);
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW.width / 2, 420);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`BEST SCORE  ${world.best}`, VIEW.width / 2, 462);
  }
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 26, 0.68)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = COLORS.danger;
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW.width / 2, 200);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('F I N A L   S C O R E', VIEW.width / 2, 252);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(String(world.score), VIEW.width / 2, 316);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Reached wave ${world.wave}  •  ${world.stats.kills} crystals shattered  •  ${world.stats.shards} shards forged`, VIEW.width / 2, 356);
  if (world.score >= world.best && world.score > 0) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('★ NEW BEST SCORE ★', VIEW.width / 2, 392);
  } else if (world.best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '17px sans-serif';
    ctx.fillText(`Best score ${world.best}`, VIEW.width / 2, 392);
  }
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', VIEW.width / 2, 448);
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Draw one frame of `screen` over `world`. */
export function render(ctx, world, screen) {
  drawBackground(ctx, world);
  for (const crystal of world.crystals) drawCrystal(ctx, crystal);
  drawShards(ctx, world);
  drawBullets(ctx, world);
  if (screen !== SCREEN_TITLE) drawShip(ctx, world.ship, world.time);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  if (screen === SCREEN_PLAY) {
    drawHud(ctx, world);
    drawBanner(ctx, world);
  }
  if (screen === SCREEN_TITLE) {
    drawHud(ctx, world);
    drawTitle(ctx, world);
  }
  if (screen === SCREEN_OVER) {
    drawHud(ctx, world);
    drawGameOver(ctx, world);
  }
}
