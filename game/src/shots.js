// Screenshot scenes behind ?shot=start|play|end&seed=N. Each scene plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so every frame is what a short real game looks like — and the same seed always gives
// the same frame. The cover (play) shows a busy mid-wave fight: score, combo, wave, lives,
// bullets, shards and splitting crystals all on screen at once.
import { VIEW } from './config.js';
import { resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 5; // title over a field that is already alive
const PLAY_SECONDS = 12; // mid-wave-1 fight: the field is at its busiest, score already big
const PLAY_BEFORE_IDLE_SECONDS = 12; // the end scene's pilot plays well first, so the
const END_LIMIT_SECONDS = 600; // final score is a real one — then it stops and gets caught

/** Where the autopilot wants to fly: toward the nearest crystal, and away when one is about to ram the ship. */
function autopilot(world, careful) {
  const ship = world.ship;
  let target = null;
  let targetDistance = Infinity;
  let threat = null;
  let threatDistance = Infinity;
  for (const crystal of world.crystals) {
    const dx = crystal.x - ship.x;
    const dy = crystal.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < targetDistance) {
      targetDistance = distance;
      target = crystal;
    }
    // A crystal is a threat when it is close and closing in.
    const closing = (dx * crystal.vx + dy * crystal.vy) / (distance || 1);
    if (distance < 150 && closing < 0 && distance < threatDistance) {
      threatDistance = distance;
      threat = crystal;
    }
  }
  let thrustX = 0;
  let thrustY = 0;
  if (careful && threat !== null) {
    thrustX = (ship.x - threat.x) / (threatDistance || 1);
    thrustY = (ship.y - threat.y) / (threatDistance || 1);
  } else if (target !== null) {
    thrustX = (target.x - ship.x) / (targetDistance || 1);
    thrustY = (target.y - ship.y) / (targetDistance || 1);
  }
  const length = Math.hypot(thrustX, thrustY) || 1;
  // Aim at the nearest crystal; fire whenever one is roughly in front of the nose.
  const aimX = target !== null ? target.x : ship.x;
  const aimY = target !== null ? target.y : ship.y - 100;
  const aimAngle = Math.atan2(aimY - ship.y, aimX - ship.x);
  let angleDifference = aimAngle - ship.angle;
  while (angleDifference > Math.PI) angleDifference -= Math.PI * 2;
  while (angleDifference < -Math.PI) angleDifference += Math.PI * 2;
  return {
    thrustX: thrustX / length,
    thrustY: thrustY / length,
    aimX,
    aimY,
    firing: target !== null && Math.abs(angleDifference) < 0.5,
  };
}

/** The careless pilot for the end scene: it drifts, never fires, and gets caught. */
function idlePilot(ship) {
  return { thrustX: 0, thrustY: 0, aimX: ship.x, aimY: ship.y - 100, firing: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * `seed` picks the deterministic game the scene is played from.
 */
export function stageShot(name, world, seed) {
  resetWorld(world, seed);
  if (name !== 'play' && name !== 'end') {
    world.attract = true; // the title field plays on, but nobody can die in it
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, STEP, autopilot(world, true));
    }
    world.attract = false;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      stepWorld(world, STEP, autopilot(world, true));
      if (world.over) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  // The end scene's pilot fights for a while, then gives up: the game-over screen
  // shows the score of a real fight, not a ship that never fired a shot.
  for (let index = 0; index < PLAY_BEFORE_IDLE_SECONDS / STEP; index += 1) {
    stepWorld(world, STEP, autopilot(world, true));
    if (world.over) break;
  }
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    stepWorld(world, STEP, idlePilot(world.ship));
    if (world.over) break;
  }
  return { screen: SCREEN_OVER };
}

/** Centre of the arena — where a staged world leaves the ship at rest. */
export function arenaCentre() {
  return { x: VIEW.width / 2, y: VIEW.height / 2 };
}
