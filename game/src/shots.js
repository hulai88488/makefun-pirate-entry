// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (sail for the nearest X, dig it, broadside anything abeam),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { DIG_RADIUS, ISLANDS, PLAYER, STEP } from './config.js';
import { EVENT_OVER, windFactor } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;
const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

function nearestTreasure(state) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.treasures) {
    if (t.taken) continue;
    const d = Math.hypot(t.x - state.player.x, t.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function islandAhead(state) {
  const p = state.player;
  const ax = p.x + Math.cos(p.heading) * 130;
  const ay = p.y + Math.sin(p.heading) * 130;
  for (const island of ISLANDS) {
    if (Math.hypot(ax - island.x, ay - island.y) < island.r + 30) return island;
  }
  return null;
}

/**
 * Steer the sloop: for the X when there is one to dig, else for the nearest
 * enemy; tack off the wind instead of sailing into irons; keep clear of land.
 */
function autopilot(state, reckless) {
  const p = state.player;
  const controls = {
    turn: 0, sail: 0, firePort: false, fireStarboard: false, interact: false, undock: false,
  };
  const treasure = nearestTreasure(state);
  const enemy = nearestEnemy(state);
  let target = treasure;
  let targetD = treasure ? Math.hypot(treasure.x - p.x, treasure.y - p.y) : Infinity;
  if (reckless && enemy) {
    target = enemy;
    targetD = Math.hypot(enemy.x - p.x, enemy.y - p.y);
  } else if (!treasure && enemy) {
    target = enemy;
    targetD = Math.hypot(enemy.x - p.x, enemy.y - p.y);
  }
  if (!target) return controls;
  let desired = Math.atan2(target.y - p.y, target.x - p.x);
  // Tack: if the rhumb line is into the wind, aim 60 degrees off it instead.
  if (windFactor(desired, state.wind.direction) < 0.3) {
    desired = state.wind.direction + 1.1;
  }
  const island = islandAhead(state);
  if (island && !reckless) {
    const away = Math.atan2(p.y - island.y, p.x - island.x);
    desired = away;
  }
  const diff = wrapAngle(desired - p.heading);
  controls.turn = diff > 0.15 ? 1 : diff < -0.15 ? -1 : 0;
  const wantSail = targetD < DIG_RADIUS + 20 && treasure && target === treasure ? 0 : 3;
  controls.sail = wantSail > p.sail ? 1 : wantSail < p.sail ? -1 : 0;
  if (treasure && target === treasure && targetD < DIG_RADIUS) controls.interact = true;
  if (enemy) {
    const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (d < PLAYER.cannonRange) {
      const toEnemy = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      const abeam = wrapAngle(toEnemy - p.heading);
      if (Math.abs(Math.abs(abeam) - Math.PI / 2) < 0.5) {
        if (abeam > 0) controls.fireStarboard = true;
        else controls.firePort = true;
      }
    }
  }
  return controls;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { turn: 0, sail: 0, firePort: false, fireStarboard: false, interact: false, undock: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const reckless = name === 'end';
  const limit = reckless ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, reckless), false) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.score() };
}
