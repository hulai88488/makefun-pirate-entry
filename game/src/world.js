// Black Tide's world: one ship, a shifting wind, enemy sails, treasure X marks
// and two ports. Pure logic, no drawing and no browser calls, so a Node test
// can sail a whole voyage. Fixed 1/60 s steps; every number lives in config.js.
import {
  CARGO, DIG_RADIUS, DIG_SECONDS, ENEMY, ENEMY_SPAWN_SECONDS, ISLANDS,
  MAX_ENEMIES, PLAYER, PORTS, SEA_H, SEA_W, SHOP, STEP, TREASURE_COUNT,
  VOYAGE_SECONDS, WIND,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_SUNK = 2;
export const EVENT_TREASURE = 4;
export const EVENT_OVER = 8;
export const EVENT_DOCK = 16;

const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** How much of the wind a heading catches: dead downwind is 1, in irons is 0.15. */
export function windFactor(heading, windDirection) {
  const d = Math.abs(wrapAngle(heading - windDirection));
  if (d < 0.6) return 0.15;
  return 0.55 + 0.45 * ((d - 0.6) / (Math.PI - 0.6));
}

function clearOfIslands(x, y, margin) {
  for (const island of ISLANDS) {
    if (distance(x, y, island.x, island.y) < island.r + margin) return false;
  }
  return true;
}

function randomSeaPoint(random, margin) {
  for (let tries = 0; tries < 40; tries += 1) {
    const x = random.range(160, SEA_W - 160);
    const y = random.range(160, SEA_H - 160);
    if (clearOfIslands(x, y, margin)) return { x, y };
  }
  return { x: SEA_W / 2, y: SEA_H / 2 };
}

function makeTreasure(random) {
  const at = randomSeaPoint(random, 260);
  return { x: at.x, y: at.y, taken: false, dig: 0 };
}

function makeEnemy(random, kind, x, y) {
  const spec = ENEMY[kind];
  return {
    kind, x, y,
    heading: random.range(0, TAU),
    speed: 0,
    hull: spec.hull,
    maxHull: spec.hull,
    reload: random.range(1, 2),
    flash: 0,
    smoke: 0,
    guardX: x,
    guardY: y,
  };
}

export function createWorld(random) {
  const state = {
    time: 0,
    timeLeft: VOYAGE_SECONDS,
    gold: 0,
    cargo: 0,
    crew: PLAYER.crew,
    gunsPerSide: PLAYER.gunsPerSide,
    sunk: 0,
    over: false,
    won: false,
    docked: null,
    shake: 0,
    wind: { direction: WIND.startDirection, strength: WIND.startStrength },
    player: null,
    enemies: [],
    balls: [],
    loot: [],
    particles: [],
    floaters: [],
    toasts: [],
    treasures: [],
    spawnTimer: 4,
    respawnTimer: 0,
  };

  function reset() {
    state.time = 0;
    state.timeLeft = VOYAGE_SECONDS;
    state.gold = 0;
    state.cargo = 0;
    state.crew = PLAYER.crew;
    state.gunsPerSide = PLAYER.gunsPerSide;
    state.sunk = 0;
    state.over = false;
    state.won = false;
    state.docked = null;
    state.shake = 0;
    state.wind = { direction: WIND.startDirection, strength: WIND.startStrength };
    state.player = {
      x: 640, y: 620, heading: 0.3, speed: 0, sail: 2,
      hull: PLAYER.hull, reloadPort: 0, reloadStarboard: 0, flash: 0,
    };
    state.enemies = [];
    state.balls = [];
    state.loot = [];
    state.particles = [];
    state.floaters = [];
    state.toasts = [];
    state.treasures = [];
    for (let i = 0; i < TREASURE_COUNT; i += 1) state.treasures.push(makeTreasure(random));
    for (let i = 0; i < 3; i += 1) {
      const at = randomSeaPoint(random, 500);
      if (distance(at.x, at.y, state.player.x, state.player.y) < 600) continue;
      const kind = i === 0 ? 'guard' : 'raider';
      const enemy = makeEnemy(random, kind, at.x, at.y);
      if (kind === 'guard' && state.treasures[0]) {
        enemy.guardX = state.treasures[0].x;
        enemy.guardY = state.treasures[0].y;
        enemy.x = state.treasures[0].x + 180;
        enemy.y = state.treasures[0].y + 60;
      }
      state.enemies.push(enemy);
    }
    state.spawnTimer = ENEMY_SPAWN_SECONDS;
    state.respawnTimer = 0;
    toast('Set sail — find the X, mind the wind!');
  }

  function toast(text) {
    state.toasts.push({ text, life: 3 });
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.1 });
  }

  function burst(x, y, kind, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, TAU);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: random.range(0.4, 1.1), maxLife: 1.1, kind,
      });
    }
  }

  function sailSpeed(ship, maxSpeed, sailLevel, cargoUnits) {
    const load = 1 - cargoUnits * CARGO.speedPenaltyPerUnit;
    const target = (sailLevel / (PLAYER.sailLevels - 1)) * maxSpeed
      * windFactor(ship.heading, state.wind.direction) * Math.max(0.4, load);
    return target;
  }

  function pushOutOfIslands(ship, radius) {
    for (const island of ISLANDS) {
      const d = distance(ship.x, ship.y, island.x, island.y);
      const min = island.r + radius * 0.6;
      if (d < min && d > 0.01) {
        const push = (min - d) / min;
        ship.x += ((ship.x - island.x) / d) * push * min * 0.2;
        ship.y += ((ship.y - island.y) / d) * push * min * 0.2;
        return true;
      }
    }
    return false;
  }

  function fireBroadside(ship, side, guns, damage, isPlayer) {
    // side: -1 is port (left), +1 is starboard (right) of the heading.
    const base = ship.heading + (side * Math.PI) / 2;
    for (let i = 0; i < guns; i += 1) {
      const along = (i - (guns - 1) / 2) * 14;
      const spread = random.range(-0.06, 0.06);
      const a = base + spread;
      state.balls.push({
        x: ship.x + Math.cos(ship.heading) * along + Math.cos(a) * 26,
        y: ship.y + Math.sin(ship.heading) * along + Math.sin(a) * 26,
        vx: Math.cos(a) * PLAYER.ballSpeed,
        vy: Math.sin(a) * PLAYER.ballSpeed,
        life: PLAYER.cannonRange / PLAYER.ballSpeed,
        damage,
        fromPlayer: isPlayer,
      });
    }
    burst(ship.x + Math.cos(base) * 26, ship.y + Math.sin(base) * 26, 'smoke', 6, 40);
    if (isPlayer) state.shake = Math.max(state.shake, 5);
  }

  function damageEnemy(enemy, amount, x, y) {
    enemy.hull -= amount;
    enemy.flash = 0.15;
    floater(x, y, `-${amount}`, '#ffd34d');
    burst(x, y, 'wood', 8, 120);
    if (enemy.hull <= 0) {
      state.sunk += 1;
      state.gold += ENEMY[enemy.kind].gold;
      burst(enemy.x, enemy.y, 'wood', 26, 180);
      burst(enemy.x, enemy.y, 'smoke', 18, 60);
      floater(enemy.x, enemy.y - 30, `SUNK! +${ENEMY[enemy.kind].gold}g`, '#ffd34d');
      toast(enemy.kind === 'hunter' ? 'Hunter sunk!' : 'Enemy sunk!');
      for (let i = 0; i < 3; i += 1) {
        state.loot.push({
          x: enemy.x + random.range(-40, 40),
          y: enemy.y + random.range(-40, 40),
          value: CARGO.lootValue, life: 25,
        });
      }
      state.enemies.splice(state.enemies.indexOf(enemy), 1);
      return EVENT_SUNK;
    }
    return EVENT_NONE;
  }

  function damagePlayer(amount, x, y) {
    const p = state.player;
    p.hull -= amount;
    p.flash = 0.15;
    state.shake = Math.max(state.shake, 7);
    floater(x, y, `-${amount}`, '#ff7a5c');
    burst(x, y, 'wood', 8, 120);
    if (p.hull <= 0) {
      p.hull = 0;
      state.over = true;
      state.won = false;
      return EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function stepPlayer(dt, controls) {
    const p = state.player;
    if (state.docked) return EVENT_NONE;
    if (controls.sail !== 0) {
      p.sail = Math.max(0, Math.min(PLAYER.sailLevels - 1, p.sail + controls.sail));
    }
    const speedFraction = 0.35 + 0.65 * (p.speed / PLAYER.maxSpeed);
    p.heading += controls.turn * PLAYER.turnRate * speedFraction * dt;
    const target = sailSpeed(p, PLAYER.maxSpeed, p.sail, state.cargo);
    p.speed += (target - p.speed) * Math.min(1, dt * 1.2);
    p.x += Math.cos(p.heading) * p.speed * dt;
    p.y += Math.sin(p.heading) * p.speed * dt;
    p.x = Math.max(30, Math.min(SEA_W - 30, p.x));
    p.y = Math.max(30, Math.min(SEA_H - 30, p.y));
    if (pushOutOfIslands(p, PLAYER.radius) && p.speed > 60) {
      p.speed *= 0.5;
      if (state.time % 1 < dt * 2) damagePlayer(1, p.x, p.y);
    }
    p.reloadPort = Math.max(0, p.reloadPort - dt);
    p.reloadStarboard = Math.max(0, p.reloadStarboard - dt);
    p.flash = Math.max(0, p.flash - dt);
    const reload = Math.max(
      PLAYER.minReloadSeconds,
      PLAYER.reloadSeconds - PLAYER.reloadPerCrew * state.crew,
    );
    let events = EVENT_NONE;
    if (controls.firePort && p.reloadPort <= 0) {
      fireBroadside(p, -1, state.gunsPerSide, PLAYER.cannonDamage, true);
      p.reloadPort = reload;
    }
    if (controls.fireStarboard && p.reloadStarboard <= 0) {
      fireBroadside(p, 1, state.gunsPerSide, PLAYER.cannonDamage, true);
      p.reloadStarboard = reload;
    }
    return events;
  }

  function stepEnemy(dt, enemy, attract) {
    const spec = ENEMY[enemy.kind];
    const p = state.player;
    let wantX = p.x;
    let wantY = p.y;
    let wantRange = 230;
    if (enemy.kind === 'guard') {
      wantX = enemy.guardX;
      wantY = enemy.guardY;
      wantRange = 320;
    }
    const d = distance(enemy.x, enemy.y, wantX, wantY);
    const toTarget = Math.atan2(wantY - enemy.y, wantX - enemy.x);
    let steer = 0;
    if (enemy.kind === 'guard' && d < 120) {
      steer = 0.4; // patrol a slow circle around the X
    } else if (d > wantRange + 60) {
      steer = wrapAngle(toTarget - enemy.heading);
    } else if (d < wantRange - 60) {
      steer = wrapAngle(toTarget + Math.PI - enemy.heading);
    } else {
      // Hold a broadside: sail so the player sits abeam.
      const abeam = Math.atan2(p.y - enemy.y, p.x - enemy.x) + Math.PI / 2;
      steer = wrapAngle(abeam - enemy.heading);
    }
    enemy.heading += Math.max(-1, Math.min(1, steer)) * spec.turnRate * dt;
    const target = sailSpeed(enemy, spec.maxSpeed, PLAYER.sailLevels - 1, 0);
    enemy.speed += (target - enemy.speed) * Math.min(1, dt);
    enemy.x += Math.cos(enemy.heading) * enemy.speed * dt;
    enemy.y += Math.sin(enemy.heading) * enemy.speed * dt;
    enemy.x = Math.max(30, Math.min(SEA_W - 30, enemy.x));
    enemy.y = Math.max(30, Math.min(SEA_H - 30, enemy.y));
    pushOutOfIslands(enemy, spec.radius);
    enemy.reload = Math.max(0, enemy.reload - dt);
    enemy.flash = Math.max(0, enemy.flash - dt);
    // Fire when the player is abeam and inside the guns' reach. Never in attract mode.
    const dp = distance(enemy.x, enemy.y, p.x, p.y);
    if (!attract && enemy.reload <= 0 && dp < PLAYER.cannonRange && !state.over && !state.docked) {
      const toPlayer = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      const abeam = Math.abs(wrapAngle(toPlayer - enemy.heading));
      if (Math.abs(abeam - Math.PI / 2) < 0.45) {
        fireBroadside(enemy, abeam > Math.PI / 2 ? -1 : 1, spec.guns, spec.damage, false);
        enemy.reload = spec.reload;
      }
    }
  }

  function stepBalls(dt, attract) {
    let events = EVENT_NONE;
    for (let i = state.balls.length - 1; i >= 0; i -= 1) {
      const ball = state.balls[i];
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.life -= dt;
      let spent = ball.life <= 0;
      if (!spent) {
        if (ball.fromPlayer) {
          for (const enemy of [...state.enemies]) {
            if (distance(ball.x, ball.y, enemy.x, enemy.y) < ENEMY[enemy.kind].radius + 6) {
              events |= damageEnemy(enemy, ball.damage, ball.x, ball.y);
              spent = true;
              break;
            }
          }
        } else if (!state.docked && !attract) {
          const p = state.player;
          if (distance(ball.x, ball.y, p.x, p.y) < PLAYER.radius + 6) {
            events |= damagePlayer(ball.damage, ball.x, ball.y);
            spent = true;
          }
        }
      }
      if (!spent) {
        for (const island of ISLANDS) {
          if (distance(ball.x, ball.y, island.x, island.y) < island.r) {
            burst(ball.x, ball.y, 'splash', 4, 60);
            spent = true;
            break;
          }
        }
      }
      if (spent) {
        if (ball.life > 0) burst(ball.x, ball.y, 'splash', 3, 50);
        state.balls.splice(i, 1);
      }
    }
    return events;
  }

  function stepLoot(dt) {
    const p = state.player;
    for (let i = state.loot.length - 1; i >= 0; i -= 1) {
      const coin = state.loot[i];
      coin.life -= dt;
      if (coin.life <= 0 || distance(coin.x, coin.y, p.x, p.y) < PLAYER.radius + 14) {
        if (coin.life > 0) {
          state.gold += coin.value;
          floater(coin.x, coin.y, `+${coin.value}g`, '#ffd34d');
        }
        state.loot.splice(i, 1);
      }
    }
  }

  function stepTreasure(dt, controls) {
    const p = state.player;
    let events = EVENT_NONE;
    for (const t of state.treasures) {
      if (t.taken) continue;
      if (distance(p.x, p.y, t.x, t.y) < DIG_RADIUS && !state.docked && !state.over) {
        if (controls.interact) {
          t.dig += dt;
          if (t.dig >= DIG_SECONDS) {
            t.taken = true;
            state.respawnTimer = 20;
            if (state.cargo < PLAYER.cargoHold + (state.holdBonus || 0)) {
              state.cargo += 1;
              toast(`Chest hauled aboard! Cargo ${state.cargo} — sell it at a port.`);
            } else {
              state.gold += CARGO.chestValue;
              toast(`Hold full — chest sold on the spot for ${CARGO.chestValue}g.`);
            }
            events |= EVENT_TREASURE;
          }
        } else {
          t.dig = Math.max(0, t.dig - dt * 2);
        }
      } else {
        t.dig = 0;
      }
    }
    if (state.respawnTimer > 0) {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0) state.treasures.push(makeTreasure(random));
    }
    return events;
  }

  function stepDock(dt, controls) {
    const p = state.player;
    let events = EVENT_NONE;
    if (state.docked) {
      if (controls.undock) {
        state.docked = null;
        toast('Weigh anchor — back to the open sea.');
      }
      return events;
    }
    for (const port of PORTS) {
      if (distance(p.x, p.y, port.x, port.y) < port.radius && controls.interact) {
        state.docked = port;
        p.speed = 0;
        toast(`Docked at ${port.name} — trade, repair, hire.`);
        events |= EVENT_DOCK;
        break;
      }
    }
    return events;
  }

  /** Shop actions while docked: 1 sell cargo, 2 repair, 3 hire crew, 4 buy guns, 5 bigger hold. */
  function shop(action) {
    if (!state.docked) return false;
    const p = state.player;
    if (action === 'sell') {
      if (state.cargo === 0) return false;
      state.gold += state.cargo * CARGO.chestValue;
      toast(`Sold ${state.cargo} cargo for ${state.cargo * CARGO.chestValue}g.`);
      state.cargo = 0;
      return true;
    }
    if (action === 'repair') {
      const missing = PLAYER.hull - p.hull;
      if (missing <= 0 || state.gold < missing * SHOP.repairPerHull) return false;
      state.gold -= Math.ceil(missing * SHOP.repairPerHull);
      p.hull = PLAYER.hull;
      toast('Hull patched good as new.');
      return true;
    }
    if (action === 'crew') {
      if (state.crew >= SHOP.maxCrew || state.gold < SHOP.crewCost) return false;
      state.gold -= SHOP.crewCost;
      state.crew += 2;
      toast(`Two hands signed on. Crew ${state.crew} — faster guns.`);
      return true;
    }
    if (action === 'guns') {
      if (state.gunsPerSide >= SHOP.maxGunsPerSide || state.gold < SHOP.gunCost) return false;
      state.gold -= SHOP.gunCost;
      state.gunsPerSide += 1;
      toast(`Another cannon per side. Guns ${state.gunsPerSide}.`);
      return true;
    }
    if (action === 'hold') {
      if ((state.holdBonus || 0) >= 6 || state.gold < SHOP.holdCost) return false;
      state.gold -= SHOP.holdCost;
      state.holdBonus = (state.holdBonus || 0) + 2;
      toast('Hold deepened — two more cargo.');
      return true;
    }
    return false;
  }

  function score() {
    return state.gold + state.cargo * CARGO.chestValue;
  }

  function step(dt, controls, attract) {
    if (state.over) return EVENT_OVER;
    state.time += dt;
    // The wind veers slowly and breathes; sailing is never the same twice.
    state.wind.direction += WIND.veerPerSecond * dt;
    state.wind.strength = WIND.minStrength
      + ((WIND.maxStrength - WIND.minStrength) * (0.5 + 0.5 * Math.sin(state.time * 0.05)));
    if (!attract) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.over = true;
        state.won = true;
        return EVENT_OVER;
      }
    }
    let events = EVENT_NONE;
    if (attract) {
      const p = state.player;
      p.sail = 2;
      p.heading += 0.12 * dt;
      const target = sailSpeed(p, PLAYER.maxSpeed, p.sail, 0);
      p.speed += (target - p.speed) * Math.min(1, dt);
      p.x += Math.cos(p.heading) * p.speed * dt;
      p.y += Math.sin(p.heading) * p.speed * dt;
      p.x = Math.max(200, Math.min(SEA_W - 200, p.x));
      p.y = Math.max(200, Math.min(SEA_H - 200, p.y));
    } else {
      events |= stepPlayer(dt, controls);
      events |= stepTreasure(dt, controls);
      events |= stepDock(dt, controls);
    }
    for (const enemy of [...state.enemies]) stepEnemy(dt, enemy, attract);
    events |= stepBalls(dt, attract);
    stepLoot(dt);
    // Keep the sea busy: fresh sails over the horizon.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < MAX_ENEMIES && !state.over) {
      state.spawnTimer = ENEMY_SPAWN_SECONDS;
      const at = randomSeaPoint(random, 500);
      const kind = random.pick(['raider', 'raider', 'hunter']);
      state.enemies.push(makeEnemy(random, kind, at.x, at.y));
      toast('A sail on the horizon!');
    }
    // Ship-to-ship bumps: push apart, no damage, just a nudge.
    for (const enemy of state.enemies) {
      const d = distance(state.player.x, state.player.y, enemy.x, enemy.y);
      const min = PLAYER.radius + ENEMY[enemy.kind].radius;
      if (d < min && d > 0.01) {
        const push = (min - d) / 2;
        const nx = (enemy.x - state.player.x) / d;
        const ny = (enemy.y - state.player.y) / d;
        enemy.x += nx * push;
        enemy.y += ny * push;
        state.player.x -= nx * push;
        state.player.y -= ny * push;
      }
    }
    for (const t of state.toasts) t.life -= dt;
    state.toasts = state.toasts.filter((t) => t.life > 0);
    for (const f of state.floaters) {
      f.life -= dt;
      f.y -= 24 * dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    state.shake = Math.max(0, state.shake - dt * 22);
    if (state.over) return EVENT_OVER;
    return events;
  }

  reset();

  return { state, reset, step, shop, score, windFactor };
}
