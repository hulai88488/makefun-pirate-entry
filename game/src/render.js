// Black Tide's renderer: one Canvas 2D painter for the sea, the ships and every
// screen. It draws a charted sea — parchment grid, compass rose, wave marks —
// and a crew & cargo panel, a wind compass, a minimap and a cannon arc on the
// water, so a single screenshot shows the whole game.
import {
  CARGO, DIG_RADIUS, ISLANDS, PLAYER, PORTS, SEA_H, SEA_W, SHOP, VIEW_H, VIEW_W,
} from './config.js';
import { ENEMY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function compassPoint(direction) {
  const points = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
  const index = Math.round(((direction + Math.PI / 4) % TAU) / (Math.PI / 4)) % 8;
  return points[(index + 8) % 8];
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Fixed wave marks, placed once by index math so the sea never shimmers.
  const waves = [];
  for (let i = 0; i < 260; i += 1) {
    const x = ((i * 613) % SEA_W) + 40;
    const y = ((i * 997) % SEA_H) + 40;
    waves.push({ x, y, phase: (i % 7) * 0.9, len: 14 + (i % 5) * 4 });
  }

  function drawSea(camera) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    gradient.addColorStop(0, '#0e4a5e');
    gradient.addColorStop(1, '#0a3547');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Chart grid, faint, as if ruled on the map.
    ctx.strokeStyle = 'rgba(214, 196, 150, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= SEA_W; x += 200) {
      ctx.moveTo(x - camera.x, 0);
      ctx.lineTo(x - camera.x, VIEW_H);
    }
    for (let y = 0; y <= SEA_H; y += 200) {
      ctx.moveTo(0, y - camera.y);
      ctx.lineTo(VIEW_W, y - camera.y);
    }
    ctx.stroke();
    // Wave marks, only the ones on screen.
    ctx.strokeStyle = 'rgba(190, 225, 235, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const w of waves) {
      const sx = w.x - camera.x;
      const sy = w.y - camera.y;
      if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
      const bob = Math.sin(w.phase + camera.x * 0.001) * 2;
      ctx.moveTo(sx - w.len / 2, sy + bob);
      ctx.quadraticCurveTo(sx, sy - 5 + bob, sx + w.len / 2, sy + bob);
    }
    ctx.stroke();
    drawCompassRose(3050 - camera.x, 330 - camera.y);
  }

  function drawCompassRose(x, y) {
    if (x < -120 || x > VIEW_W + 120 || y < -120 || y > VIEW_H + 120) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(214, 196, 150, 0.55)';
    ctx.fillStyle = 'rgba(214, 196, 150, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const long = i % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * (long ? 64 : 46), Math.sin(a) * (long ? 64 : 46));
      ctx.stroke();
    }
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -78);
    ctx.restore();
  }

  function drawIsland(island, camera) {
    const x = island.x - camera.x;
    const y = island.y - camera.y;
    if (x < -220 || x > VIEW_W + 220 || y < -220 || y > VIEW_H + 220) return;
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.ellipse(x, y, island.r, island.r * 0.78, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8fae5d';
    ctx.beginPath();
    ctx.ellipse(x - 8, y - 6, island.r * 0.62, island.r * 0.48, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5d7d3a';
    for (let i = 0; i < 5; i += 1) {
      const px = x + Math.cos(i * 1.9) * island.r * 0.4;
      const py = y + Math.sin(i * 2.3) * island.r * 0.3;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90, 60, 20, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, island.r, island.r * 0.78, 0.3, 0, TAU);
    ctx.stroke();
  }

  function drawPort(port, camera) {
    const x = port.x - camera.x;
    const y = port.y - camera.y;
    if (x < -140 || x > VIEW_W + 140 || y < -140 || y > VIEW_H + 140) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(255, 220, 130, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, port.radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-34, -8, 68, 16);
    ctx.fillStyle = '#9c6b3f';
    for (let i = -3; i <= 3; i += 1) ctx.fillRect(i * 10 - 1, -8, 2, 16);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`⚓ ${port.name}`, 0, -16);
    ctx.restore();
  }

  function drawTreasure(treasure, camera, time) {
    if (treasure.taken) return;
    const x = treasure.x - camera.x;
    const y = treasure.y - camera.y;
    if (x < -100 || x > VIEW_W + 100 || y < -100 || y > VIEW_H + 100) return;
    const pulse = 1 + 0.08 * Math.sin(time * 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(255, 90, 70, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18 * pulse, -18 * pulse);
    ctx.lineTo(18 * pulse, 18 * pulse);
    ctx.moveTo(18 * pulse, -18 * pulse);
    ctx.lineTo(-18 * pulse, 18 * pulse);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 90, 70, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, DIG_RADIUS, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    if (treasure.dig > 0) {
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + TAU * (treasure.dig / 3));
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Keep the label on screen when the X sits near an edge.
    const label = 'X MARKS THE SPOT — HOLD E TO DIG';
    const halfLabel = ctx.measureText(label).width / 2;
    const labelX = Math.max(-x + halfLabel + 8, Math.min(-x + VIEW_W - halfLabel - 8, 0));
    ctx.fillText(label, labelX, 40);
    ctx.restore();
  }

  function drawWake(x, y, heading, speed) {
    if (speed < 12) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.strokeStyle = 'rgba(220, 240, 245, 0.4)';
    ctx.lineWidth = 3;
    const len = Math.min(70, speed * 0.45);
    ctx.beginPath();
    ctx.moveTo(-22, -10);
    ctx.lineTo(-22 - len, -16);
    ctx.moveTo(-22, 10);
    ctx.lineTo(-22 - len, 16);
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(x, y, heading, radius, sailLevel, colors, flash, smoke) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    // Hull: pointed bow, round stern, plank lines.
    ctx.fillStyle = colors.hull;
    ctx.beginPath();
    ctx.moveTo(radius + 8, 0);
    ctx.quadraticCurveTo(radius * 0.4, radius * 0.85, -radius * 0.8, radius * 0.6);
    ctx.quadraticCurveTo(-radius, 0, -radius * 0.8, -radius * 0.6);
    ctx.quadraticCurveTo(radius * 0.4, -radius * 0.85, radius + 8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-radius * 0.7, i * radius * 0.35);
      ctx.lineTo(radius * 0.7, i * radius * 0.35);
      ctx.stroke();
    }
    // Sails: cream cloth across the beam, one per sail level, billowing.
    ctx.fillStyle = colors.sail;
    for (let i = 0; i < sailLevel; i += 1) {
      const sx = -radius * 0.45 + i * radius * 0.55;
      const w = radius * 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, -w / 2);
      ctx.quadraticCurveTo(sx + 8, 0, sx, w / 2);
      ctx.lineTo(sx + 10, w / 2 - 3);
      ctx.quadraticCurveTo(sx + 16, 0, sx + 10, -w / 2 + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.stroke();
    }
    // Mast dots and the flag at the stern.
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.arc(-radius * 0.2, 0, 3, 0, TAU);
    ctx.arc(radius * 0.35, 0, 3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = colors.flag;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.9, 0);
    ctx.lineTo(-radius * 0.9 - 12, 0);
    ctx.stroke();
    ctx.fillStyle = colors.flag;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.9 - 12, -7);
    ctx.lineTo(-radius * 0.9 - 26, 0);
    ctx.lineTo(-radius * 0.9 - 12, 7);
    ctx.closePath();
    ctx.fill();
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 220, 120, ${Math.min(0.7, flash * 4)})`;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 6, 0, TAU);
      ctx.fill();
    }
    if (smoke > 0) {
      ctx.fillStyle = `rgba(60, 60, 60, ${Math.min(0.5, smoke)})`;
      ctx.beginPath();
      ctx.arc(-radius * 0.4, -radius * 0.3, 8, 0, TAU);
      ctx.arc(-radius * 0.1, radius * 0.2, 6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** The broadside arc on the water: dashed range ring, both sides faint, the ready side bright. */
  function drawCannonArc(state, camera) {
    const p = state.player;
    const x = p.x - camera.x;
    const y = p.y - camera.y;
    const range = PLAYER.cannonRange;
    const spread = 0.42;
    for (const side of [-1, 1]) {
      const ready = side === -1 ? p.reloadPort <= 0 : p.reloadStarboard <= 0;
      const centre = p.heading + (side * Math.PI) / 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = ready ? 'rgba(255, 211, 77, 0.85)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = ready ? 3 : 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, range, centre - spread, centre + spread);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(Math.cos(centre - spread) * 26, Math.sin(centre - spread) * 26);
      ctx.lineTo(Math.cos(centre - spread) * range, Math.sin(centre - spread) * range);
      ctx.moveTo(Math.cos(centre + spread) * 26, Math.sin(centre + spread) * 26);
      ctx.lineTo(Math.cos(centre + spread) * range, Math.sin(centre + spread) * range);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBallsAndLoot(state, camera) {
    for (const ball of state.balls) {
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.arc(ball.x - camera.x, ball.y - camera.y, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(ball.x - camera.x - 1, ball.y - camera.y - 1, 2, 0, TAU);
      ctx.fill();
    }
    for (const coin of state.loot) {
      const bob = Math.sin(state.time * 4 + coin.x) * 2;
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.arc(coin.x - camera.x, coin.y - camera.y + bob, 7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#a67c00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const pt of state.particles) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      if (pt.kind === 'splash') ctx.fillStyle = `rgba(200, 235, 245, ${alpha})`;
      else if (pt.kind === 'wood') ctx.fillStyle = `rgba(150, 100, 50, ${alpha})`;
      else ctx.fillStyle = `rgba(70, 70, 70, ${alpha * 0.8})`;
      ctx.beginPath();
      ctx.arc(pt.x - camera.x, pt.y - camera.y, pt.kind === 'smoke' ? 9 : 4, 0, TAU);
      ctx.fill();
    }
    for (const f of state.floaters) {
      ctx.fillStyle = f.color;
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
    }
  }

  function bar(x, y, w, h, fraction, color, back) {
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(fraction, 0, 1), h);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(8, 28, 40, 0.82)';
    ctx.fillRect(0, 0, VIEW_W, 46);
    ctx.fillStyle = '#f4e8c8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`GOLD  ${state.gold}`, 18, 24);
    ctx.fillText(`CARGO  ${state.cargo}`, 190, 24);
    ctx.fillText(`SUNK  ${state.sunk}`, 330, 24);
    ctx.fillStyle = state.timeLeft < 30 ? '#ff7a5c' : '#f4e8c8';
    ctx.textAlign = 'center';
    ctx.fillText(`VOYAGE  ${formatTime(state.timeLeft)}`, VIEW_W / 2, 24);
    // Wind compass: where the wind blows to, and how hard.
    const wind = state.wind;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4e8c8';
    ctx.fillText(`WIND ${compassPoint(wind.direction)} ${Math.round(wind.strength)}kt`, VIEW_W - 66, 24);
    ctx.save();
    ctx.translate(VIEW_W - 44, 24);
    ctx.rotate(wind.direction);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -6);
    ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** The crew & cargo panel: who sails her, what she carries, how she holds up. */
  function drawCrewPanel(state) {
    const p = state.player;
    const x = 14;
    const y = 60;
    const w = 216;
    const h = 158;
    ctx.fillStyle = 'rgba(8, 28, 40, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(214, 196, 150, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('CREW & CARGO', x + 12, y + 22);
    ctx.fillStyle = '#f4e8c8';
    ctx.font = '15px Georgia, serif';
    const reload = Math.max(
      PLAYER.minReloadSeconds,
      PLAYER.reloadSeconds - PLAYER.reloadPerCrew * state.crew,
    );
    ctx.fillText(`Crew  ${state.crew}  ·  reload ${reload.toFixed(1)}s`, x + 12, y + 48);
    ctx.fillText(`Guns  ${state.gunsPerSide} per side`, x + 12, y + 72);
    ctx.fillText(`Cargo  ${state.cargo} / ${PLAYER.cargoHold + (state.holdBonus || 0)}`, x + 12, y + 96);
    for (let i = 0; i < PLAYER.cargoHold + (state.holdBonus || 0); i += 1) {
      ctx.fillStyle = i < state.cargo ? '#ffd34d' : 'rgba(244, 232, 200, 0.25)';
      ctx.fillRect(x + 12 + i * 18, y + 106, 14, 12);
    }
    ctx.fillStyle = '#f4e8c8';
    ctx.fillText('Hull', x + 12, y + 144);
    const hullColor = p.hull > 50 ? '#6fbf5a' : p.hull > 25 ? '#e0a83c' : '#d94f3d';
    bar(x + 56, y + 132, 148, 12, p.hull / PLAYER.hull, hullColor, 'rgba(0,0,0,0.5)');
  }

  function drawSailIndicator(state) {
    const p = state.player;
    const x = 14;
    const y = 226;
    ctx.fillStyle = 'rgba(8, 28, 40, 0.82)';
    ctx.fillRect(x, y, 216, 34);
    ctx.strokeStyle = 'rgba(214, 196, 150, 0.6)';
    ctx.strokeRect(x, y, 216, 34);
    ctx.fillStyle = '#f4e8c8';
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Sails', x + 12, y + 18);
    for (let i = 0; i < PLAYER.sailLevels - 1; i += 1) {
      ctx.fillStyle = i < p.sail ? '#f4e8c8' : 'rgba(244, 232, 200, 0.25)';
      ctx.beginPath();
      ctx.moveTo(x + 70 + i * 34, y + 26);
      ctx.lineTo(x + 82 + i * 34, y + 8);
      ctx.lineTo(x + 94 + i * 34, y + 26);
      ctx.closePath();
      ctx.fill();
    }
    const inIrons = state.wind && Math.abs(((p.heading - state.wind.direction + Math.PI * 3) % TAU) - Math.PI) < 0.6;
    if (inIrons && p.sail > 0) {
      ctx.fillStyle = '#ff7a5c';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText('IN IRONS — TURN OFF THE WIND', x + 190, y + 18);
    }
  }

  function drawMinimap(state, camera) {
    const w = 230;
    const h = 166;
    const x = VIEW_W - w - 14;
    const y = VIEW_H - h - 14;
    const sx = w / SEA_W;
    const sy = h / SEA_H;
    ctx.fillStyle = 'rgba(8, 28, 40, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(214, 196, 150, 0.6)';
    ctx.strokeRect(x, y, w, h);
    for (const island of ISLANDS) {
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.arc(x + island.x * sx, y + island.y * sy, 5, 0, TAU);
      ctx.fill();
    }
    for (const port of PORTS) {
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(x + port.x * sx - 3, y + port.y * sy - 3, 6, 6);
    }
    for (const t of state.treasures) {
      if (t.taken) continue;
      ctx.strokeStyle = '#ff5a46';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + t.x * sx - 4, y + t.y * sy - 4);
      ctx.lineTo(x + t.x * sx + 4, y + t.y * sy + 4);
      ctx.moveTo(x + t.x * sx + 4, y + t.y * sy - 4);
      ctx.lineTo(x + t.x * sx - 4, y + t.y * sy + 4);
      ctx.stroke();
    }
    for (const enemy of state.enemies) {
      ctx.fillStyle = '#ff5a46';
      ctx.beginPath();
      ctx.arc(x + enemy.x * sx, y + enemy.y * sy, 3, 0, TAU);
      ctx.fill();
    }
    const p = state.player;
    ctx.save();
    ctx.translate(x + p.x * sx, y + p.y * sy);
    ctx.rotate(p.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(x + camera.x * sx, y + camera.y * sy, VIEW_W * sx, VIEW_H * sy);
    ctx.fillStyle = '#f4e8c8';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('CHART', x + 6, y - 6);
  }

  function drawToasts(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    state.toasts.forEach((toast, i) => {
      const alpha = clamp(toast.life, 0, 1);
      ctx.fillStyle = `rgba(8, 28, 40, ${0.85 * alpha})`;
      const w = ctx.measureText(toast.text).width + 36;
      ctx.fillRect(VIEW_W / 2 - w / 2, 60 + i * 40, w, 30);
      ctx.fillStyle = `rgba(255, 211, 77, ${alpha})`;
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText(toast.text, VIEW_W / 2, 76 + i * 40);
    });
  }

  function drawHint(state) {
    const p = state.player;
    let hint = '';
    for (const port of PORTS) {
      if (Math.hypot(p.x - port.x, p.y - port.y) < port.radius && !state.docked) {
        hint = `Press E to dock at ${port.name}`;
      }
    }
    for (const t of state.treasures) {
      if (!t.taken && Math.hypot(p.x - t.x, p.y - t.y) < DIG_RADIUS) {
        hint = 'Hold E to dig for the chest';
      }
    }
    if (!hint) return;
    ctx.fillStyle = 'rgba(8, 28, 40, 0.85)';
    ctx.font = 'bold 16px Georgia, serif';
    const w = ctx.measureText(hint).width + 36;
    ctx.fillRect(VIEW_W / 2 - w / 2, VIEW_H - 64, w, 32);
    ctx.fillStyle = '#ffd34d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 47);
  }

  function drawControls() {
    ctx.fillStyle = 'rgba(244, 232, 200, 0.75)';
    ctx.font = '14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('A/D steer · W/S sails · SPACE port guns · SHIFT starboard guns · E dock / dig · ESC pause', 14, VIEW_H - 14);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 20, 30, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(title, VIEW_W / 2, 250);
    ctx.fillStyle = '#f4e8c8';
    ctx.font = '20px Georgia, serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_W / 2, 310 + i * 34);
    });
  }

  /** Shop buttons: fixed rects so the main loop can hit-test clicks. */
  function shopButtons() {
    const x = VIEW_W / 2 - 260;
    const y = 210;
    const rows = [
      { action: 'sell', label: '1 · Sell all cargo' },
      { action: 'repair', label: '2 · Repair hull to full' },
      { action: 'crew', label: '3 · Hire 2 crew' },
      { action: 'guns', label: '4 · One more cannon per side' },
      { action: 'hold', label: '5 · Deepen the hold (+2 cargo)' },
    ];
    return rows.map((row, i) => ({ ...row, x, y: y + i * 56, w: 520, h: 44 }));
  }

  function drawShop(state) {
    const port = state.docked;
    if (!port) return;
    ctx.fillStyle = 'rgba(6, 20, 30, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText(port.name, VIEW_W / 2, 150);
    ctx.fillStyle = '#f4e8c8';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(`Gold ${state.gold}  ·  Cargo ${state.cargo} (worth ${state.cargo * CARGO.chestValue}g)  ·  Crew ${state.crew}  ·  Guns ${state.gunsPerSide}/side  ·  Hull ${Math.ceil(state.player.hull)}`, VIEW_W / 2, 186);
    const prices = {
      sell: `${state.cargo * CARGO.chestValue}g`,
      repair: `${Math.ceil((PLAYER.hull - state.player.hull) * SHOP.repairPerHull)}g`,
      crew: `${SHOP.crewCost}g`,
      guns: `${SHOP.gunCost}g`,
      hold: `${SHOP.holdCost}g`,
    };
    for (const button of shopButtons()) {
      ctx.fillStyle = 'rgba(20, 60, 80, 0.9)';
      ctx.fillRect(button.x, button.y, button.w, button.h);
      ctx.strokeStyle = 'rgba(214, 196, 150, 0.7)';
      ctx.strokeRect(button.x, button.y, button.w, button.h);
      ctx.fillStyle = '#f4e8c8';
      ctx.font = '18px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(button.label, button.x + 16, button.y + 23);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd34d';
      ctx.fillText(prices[button.action], button.x + button.w - 16, button.y + 23);
    }
    ctx.fillStyle = '#f4e8c8';
    ctx.font = '16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Click a trade, or press its number — Q to weigh anchor', VIEW_W / 2, 510);
  }

  function draw(state, screen, best) {
    const p = state.player;
    const camera = {
      x: clamp(p.x - VIEW_W / 2, 0, SEA_W - VIEW_W),
      y: clamp(p.y - VIEW_H / 2, 0, SEA_H - VIEW_H),
    };
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawSea(camera);
    for (const island of ISLANDS) drawIsland(island, camera);
    for (const port of PORTS) drawPort(port, camera);
    for (const t of state.treasures) drawTreasure(t, camera, state.time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawCannonArc(state, camera);
    drawWake(p.x - camera.x, p.y - camera.y, p.heading, p.speed);
    for (const enemy of state.enemies) {
      drawWake(enemy.x - camera.x, enemy.y - camera.y, enemy.heading, enemy.speed);
    }
    for (const enemy of state.enemies) {
      const spec = ENEMY[enemy.kind];
      drawShip(enemy.x - camera.x, enemy.y - camera.y, enemy.heading, spec.radius, 2, {
        hull: '#6b4a2f', sail: spec.color, flag: spec.color,
      }, enemy.flash, enemy.hull < spec.hull * 0.4 ? 0.5 : 0);
    }
    drawShip(p.x - camera.x, p.y - camera.y, p.heading, PLAYER.radius, p.sail, {
      hull: '#5a3d24', sail: '#f2e6c8', flag: '#2e6fb0',
    }, p.flash, p.hull < 35 ? 0.5 : 0);
    drawBallsAndLoot(state, camera);
    ctx.restore();

    drawTopBar(state);
    drawCrewPanel(state);
    drawSailIndicator(state);
    drawMinimap(state, camera);
    if (screen === SCREEN_PLAY) {
      drawToasts(state);
      drawHint(state);
      drawControls();
    }
    if (state.docked) drawShop(state);
    if (screen === SCREEN_TITLE) {
      overlay('BLACK TIDE', [
        'A pirate voyage in four minutes: dig the X, sink the hunters,',
        'sell the cargo — and mind the wind, she answers the helm, not you.',
        '',
        'A/D steer · W/S sails · SPACE port guns · SHIFT starboard guns',
        'E dock or dig · ESC pause · R restart',
        '',
        'Press SPACE or click to set sail',
        best > 0 ? `Best voyage: ${best} gold` : 'No voyage yet — the sea is waiting',
      ], '#ffd34d');
    } else if (screen === SCREEN_PAUSED) {
      overlay('BECALMED', ['Paused. Press ESC or SPACE to sail on.'], '#f4e8c8');
    } else if (screen === SCREEN_OVER) {
      const lines = state.won
        ? [`The voyage is done. Gold banked: ${state.gold}.`, `Cargo still aboard: ${state.cargo} — worth ${state.cargo * CARGO.chestValue}g.`]
        : ['Your ship went down with her gold.'];
      overlay(state.won ? 'VOYAGE COMPLETE' : 'SHIPWRECKED', [
        ...lines,
        `Ships sunk: ${state.sunk}  ·  Final score: ${state.gold + state.cargo * CARGO.chestValue} gold`,
        best > 0 ? `Best voyage: ${best} gold` : '',
        'Press SPACE or click to sail again',
      ], state.won ? '#ffd34d' : '#ff7a5c');
    }
  }

  return { draw, shopButtons };
}
