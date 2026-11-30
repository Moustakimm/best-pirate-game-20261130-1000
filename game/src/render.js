// The renderer: one canvas, painted every frame. The sea is a chart — deep blue
// water, faint chart lines, a compass rose, a golden sun — with parchment HUD
// panels on top: gold, hull, crew and cargo, the wind, and a little chart map.
import { ENEMY, PALETTE, PLAYER, VIEW, WORLD, compassPoint } from './config.js';
import { windKnots } from './wind.js';
import { arcPoints } from './cannons.js';
import { drawShip, drawWake } from './ships.js';
import { nearPort, scoreOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

/** The camera follows the player, centred on the ship. */
export function cameraOf(state) {
  return { x: state.player.x - VIEW.width / 2, y: state.player.y - VIEW.height / 2 };
}

export function screenToWorld(state, sx, sy) {
  const cam = cameraOf(state);
  return { x: cam.x + sx, y: cam.y + sy };
}

function drawSea(ctx, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, PALETTE.seaMid);
  grad.addColorStop(0.55, PALETTE.seaDeep);
  grad.addColorStop(1, '#07203a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Chart lines, faint, every 200 sea-miles of the world.
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.07)';
  ctx.lineWidth = 1;
  const startX = Math.floor(cam.x / 200) * 200;
  const startY = Math.floor(cam.y / 200) * 200;
  ctx.beginPath();
  for (let x = startX; x < cam.x + VIEW.width + 200; x += 200) {
    ctx.moveTo(x - cam.x, 0);
    ctx.lineTo(x - cam.x, VIEW.height);
  }
  for (let y = startY; y < cam.y + VIEW.height + 200; y += 200) {
    ctx.moveTo(0, y - cam.y);
    ctx.lineTo(VIEW.width, y - cam.y);
  }
  ctx.stroke();

  // Swell: long rolling bands that drift across the water.
  ctx.strokeStyle = 'rgba(191, 230, 239, 0.10)';
  ctx.lineWidth = 3;
  for (let band = 0; band < 5; band += 1) {
    const baseY = ((band * 173 + time * 22) % (VIEW.height + 120)) - 60;
    ctx.beginPath();
    for (let x = -20; x <= VIEW.width + 20; x += 20) {
      const y = baseY + Math.sin(x * 0.012 + time * 0.9 + band * 2.1) * 9;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Small wave ticks, seeded by position so they stay put in the world.
  ctx.strokeStyle = 'rgba(191, 230, 239, 0.22)';
  ctx.lineWidth = 1.5;
  const tickX = Math.floor(cam.x / 90) * 90;
  const tickY = Math.floor(cam.y / 90) * 90;
  ctx.beginPath();
  for (let x = tickX; x < cam.x + VIEW.width + 90; x += 90) {
    for (let y = tickY; y < cam.y + VIEW.height + 90; y += 90) {
      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const phase = (seed - Math.floor(seed)) * Math.PI * 2;
      const wx = x - cam.x + Math.sin(time * 1.4 + phase) * 6;
      const wy = y - cam.y + Math.cos(time * 1.1 + phase) * 4;
      ctx.moveTo(wx - 9, wy);
      ctx.quadraticCurveTo(wx, wy - 5, wx + 9, wy);
    }
  }
  ctx.stroke();

  // The edge of the charted sea: beyond it, uncharted dark water.
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(-WORLD.half - cam.x, -WORLD.half - cam.y, WORLD.size, WORLD.size);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(245, 185, 66, 0.8)';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('HERE BE THE EDGE OF THE CHART', -WORLD.half - cam.x + 16, -WORLD.half - cam.y + 28);
}

function drawSun(ctx, time) {
  const x = VIEW.width - 120;
  const y = 210;
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 90);
  glow.addColorStop(0, 'rgba(255, 217, 122, 0.85)');
  glow.addColorStop(1, 'rgba(255, 217, 122, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 90, y - 90, 180, 180);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(x, y, 26 + Math.sin(time * 0.8) * 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCompassRose(ctx, x, y, r, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(242, 227, 192, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(242, 227, 192, 0.75)';
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4 + Math.sin(time * 0.3) * 0.01;
    const len = i % 2 === 0 ? r : r * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.09) * len * 0.3, Math.sin(a - 0.09) * len * 0.3);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.09) * len * 0.3, Math.sin(a + 0.09) * len * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 6);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawIsland(ctx, island, cam, time) {
  const x = island.x - cam.x;
  const y = island.y - cam.y;
  if (x < -island.r - 40 || x > VIEW.width + island.r + 40 || y < -island.r - 40 || y > VIEW.height + island.r + 40) return;
  // Sand ring, then green heart.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.arc(x, y, island.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f8f5f';
  ctx.beginPath();
  ctx.arc(x, y, island.r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e7d4f';
  ctx.beginPath();
  ctx.arc(x - island.r * 0.25, y - island.r * 0.15, island.r * 0.3, 0, Math.PI * 2);
  ctx.arc(x + island.r * 0.3, y + island.r * 0.2, island.r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  // Palms, swaying.
  for (let i = 0; i < island.palms; i += 1) {
    const a = island.seed + i * 2.4;
    const px = x + Math.cos(a) * island.r * 0.45;
    const py = y + Math.sin(a) * island.r * 0.45;
    const sway = Math.sin(time * 1.2 + i) * 3;
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + sway, py - 14);
    ctx.stroke();
    ctx.fillStyle = '#2e7d4f';
    for (let f = 0; f < 4; f += 1) {
      const fa = -Math.PI / 2 + (f - 1.5) * 0.6;
      ctx.beginPath();
      ctx.ellipse(px + sway + Math.cos(fa) * 8, py - 14 + Math.sin(fa) * 4, 9, 3, fa, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPort(ctx, port, cam, time) {
  const x = port.x - cam.x;
  const y = port.y - cam.y;
  if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
  // Wooden dock reaching out to sea.
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(x + port.r * 0.4, y - 8, 110, 16);
  ctx.fillStyle = '#5d4426';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(x + port.r * 0.4 + 8 + i * 18, y - 8, 3, 16);
  // Little harbour town: roofs and a lighthouse.
  ctx.fillStyle = '#8a6b4a';
  ctx.fillRect(x - 46, y - 30, 26, 22);
  ctx.fillRect(x - 12, y - 36, 24, 28);
  ctx.fillStyle = '#c94f43';
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 30);
  ctx.lineTo(x - 33, y - 42);
  ctx.lineTo(x - 18, y - 30);
  ctx.closePath();
  ctx.moveTo(x - 14, y - 36);
  ctx.lineTo(x, y - 48);
  ctx.lineTo(x + 14, y - 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2e3c0';
  ctx.fillRect(x + 26, y - 44, 10, 36);
  ctx.fillStyle = '#d94f3d';
  ctx.fillRect(x + 26, y - 44, 10, 8);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x + 31, y - 48, 4 + Math.sin(time * 2) * 1, 0, Math.PI * 2);
  ctx.fill();
  // Name on the chart.
  ctx.fillStyle = 'rgba(242, 227, 192, 0.9)';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(port.name, x, y + port.r * 0.55);
  ctx.textAlign = 'left';
}

function drawTreasure(ctx, chest, cam, time) {
  if (chest.taken) return;
  const x = chest.x - cam.x;
  const y = chest.y - cam.y + Math.sin(time * 2 + chest.bob) * 3;
  if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) return;
  const glint = 0.5 + Math.sin(time * 3 + chest.bob) * 0.5;
  ctx.fillStyle = `rgba(255, 217, 122, ${0.25 + glint * 0.4})`;
  ctx.beginPath();
  ctx.arc(x, y - 8, 16 + glint * 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(x - 12, y - 6, 24, 14);
  ctx.fillStyle = '#8a6b4a';
  ctx.fillRect(x - 12, y - 10, 24, 7);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x - 2, y - 8, 4, 6);
}

function drawAimArc(ctx, state, cam, aimWorld) {
  if (!aimWorld) return;
  const player = state.player;
  const from = { x: player.x - cam.x, y: player.y - cam.y };
  const to = { x: aimWorld.x - cam.x, y: aimWorld.y - cam.y };
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  if (dist > PLAYER.cannonRange || dist < 30) return;
  const points = arcPoints(from.x, from.y, to.x, to.y);
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  points.forEach((p, i) => {
    const sx = p.x;
    const sy = p.y - p.h;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Target ring on the water.
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.9)';
  ctx.beginPath();
  ctx.arc(to.x, to.y, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(to.x, to.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 185, 66, 0.9)';
  ctx.fill();
}

function drawBallsAndSplashes(ctx, state, cam) {
  for (const splash of state.splashes) {
    const x = splash.x - cam.x;
    const y = splash.y - cam.y;
    const alpha = 1 - splash.age / splash.life;
    ctx.strokeStyle = `rgba(191, 230, 239, ${alpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, splash.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(191, 230, 239, ${alpha * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, splash.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const ball of state.balls) {
    const x = ball.x - cam.x;
    const y = ball.y - cam.y;
    ctx.fillStyle = 'rgba(6, 24, 44, 0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1208';
    ctx.beginPath();
    ctx.arc(x, y - (ball.h || 0), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 122, 0.7)';
    ctx.beginPath();
    ctx.arc(x - 1.5, y - (ball.h || 0) - 1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function parchmentPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(242, 227, 192, 0.94)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHud(ctx, state, time) {
  const player = state.player;
  const wind = state.wind;

  // Crew & cargo panel, top left.
  parchmentPanel(ctx, 14, 14, 300, 140);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`⚓  GOLD  ${player.gold}`, 26, 38);
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`SCORE  ${scoreOf(state)}`, 26, 60);
  // Hull bar.
  ctx.fillStyle = '#8a7a5c';
  ctx.fillRect(26, 70, 150, 12);
  ctx.fillStyle = player.hull > 35 ? '#2e7d4f' : PALETTE.danger;
  ctx.fillRect(26, 70, 150 * (player.hull / PLAYER.hullMax), 12);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`HULL  ${Math.ceil(player.hull)} / ${PLAYER.hullMax}`, 182, 81);
  ctx.fillText(`CREW  ${player.crew} hands`, 26, 104);
  ctx.fillText(`CARGO  ${player.cargo} / ${PLAYER.cargoCap} holds`, 26, 126);
  const reloadReady = player.reload <= 0;
  ctx.fillStyle = reloadReady ? '#2e7d4f' : '#8a6b4a';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(reloadReady ? 'CANNONS READY' : 'CANNONS LOADING…', 26, 140 - 0);
  // Ships sunk, small line under the panel.
  ctx.fillStyle = 'rgba(242, 227, 192, 0.9)';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`Brigs sunk: ${state.sunk}`, 16, 168);

  // Wind compass, top right — beside the golden sun.
  parchmentPanel(ctx, VIEW.width - 268, 14, 254, 96);
  const cx = VIEW.width - 222;
  const cy = 62;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 36);
  ctx.textAlign = 'left';
  // Wind arrow: points where the wind blows *to*.
  const wx = Math.cos(wind.dir);
  const wy = Math.sin(wind.dir);
  ctx.strokeStyle = '#1d5c8a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - wx * 22, cy - wy * 22);
  ctx.lineTo(cx + wx * 22, cy + wy * 22);
  ctx.stroke();
  ctx.fillStyle = '#1d5c8a';
  ctx.beginPath();
  ctx.arc(cx + wx * 24, cy + wy * 24, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`WIND  ${compassPoint(wind.dir)}`, VIEW.width - 176, 48);
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`${windKnots(wind)} knots`, VIEW.width - 176, 70);
  const aligned = Math.cos(player.heading - wind.dir);
  ctx.fillStyle = aligned < -0.5 ? PALETTE.danger : '#2e7d4f';
  ctx.fillText(aligned < -0.5 ? 'Into the wind — slow!' : aligned > 0.6 ? 'With the wind — fast!' : 'Beam wind', VIEW.width - 176, 92);

  // Chart map, bottom right.
  const mapSize = 168;
  const mx = VIEW.width - mapSize - 14;
  const my = VIEW.height - mapSize - 14;
  parchmentPanel(ctx, mx - 6, my - 6, mapSize + 12, mapSize + 12);
  const scale = mapSize / WORLD.size;
  const toMap = (wx2, wy2) => ({ x: mx + (wx2 + WORLD.half) * scale, y: my + (wy2 + WORLD.half) * scale });
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.fillRect(mx, my, mapSize, mapSize);
  for (const island of state.islands) {
    const p = toMap(island.x, island.y);
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, island.r * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const port of state.ports) {
    const p = toMap(port.x, port.y);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  for (const chest of state.treasures) {
    if (chest.taken) continue;
    const p = toMap(chest.x, chest.y);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const enemy of state.enemies) {
    const p = toMap(enemy.x, enemy.y);
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 5);
    ctx.lineTo(p.x + 4, p.y + 4);
    ctx.lineTo(p.x - 4, p.y + 4);
    ctx.closePath();
    ctx.fill();
  }
  const pp = toMap(player.x, player.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Controls, bottom left.
  ctx.fillStyle = 'rgba(10, 42, 77, 0.65)';
  ctx.beginPath();
  ctx.roundRect(14, VIEW.height - 64, 430, 50, 8);
  ctx.fill();
  ctx.fillStyle = '#f2e3c0';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('← → steer   ↑ ↓ trim sails   Click / Space: fire cannons', 26, VIEW.height - 44);
  ctx.fillText('E dock at a port   1-4 trade   P pause   R restart', 26, VIEW.height - 24);

  // Messages, centre top.
  ctx.textAlign = 'center';
  state.messages.forEach((msg, i) => {
    const alpha = Math.min(1, (5 - msg.age) / 1.5);
    ctx.fillStyle = `rgba(242, 227, 192, ${0.92 * alpha})`;
    const w = ctx.measureText(msg.text).width + 28;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - w / 2, 14 + i * 30, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = `rgba(43, 29, 14, ${alpha})`;
    ctx.font = '14px Georgia, serif';
    ctx.fillText(msg.text, VIEW.width / 2, 31 + i * 30);
  });
  ctx.textAlign = 'left';

  // Docked trading panel.
  if (player.docked) {
    const port = player.docked;
    const w = 460;
    const h = 196;
    const x = (VIEW.width - w) / 2;
    const y = VIEW.height - h - 84;
    parchmentPanel(ctx, x, y, w, h);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚓  ${port.name}  —  your gold: ${player.gold}`, VIEW.width / 2, y + 30);
    ctx.font = '15px Georgia, serif';
    ctx.fillText(`1  Buy cargo — ${port.buy} gold  (hold ${player.cargo}/${PLAYER.cargoCap})`, VIEW.width / 2, y + 62);
    ctx.fillText(`2  Sell cargo — ${port.sell} gold each`, VIEW.width / 2, y + 86);
    ctx.fillText(`3  Hire a hand — 15 gold  (crew ${player.crew}/${PLAYER.crewMax})`, VIEW.width / 2, y + 110);
    ctx.fillText(`4  Repair hull — 1 gold per 2 hull  (hull ${Math.ceil(player.hull)})`, VIEW.width / 2, y + 134);
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('Heavier cargo slows the ship — but it pays at the right port.  E to cast off.', VIEW.width / 2, y + 166);
    ctx.textAlign = 'left';
  }

  // Docking hint.
  if (!player.docked) {
    const port = nearPort(state);
    if (port && player.speed < 60) {
      ctx.fillStyle = 'rgba(242, 227, 192, 0.92)';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Press E to dock at ${port.name}`, VIEW.width / 2, VIEW.height - 96);
      ctx.textAlign = 'left';
    }
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6, 20, 38, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 320 + lines.length * 4;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  parchmentPanel(ctx, x, y, w, h);
  ctx.fillStyle = accent || PALETTE.ink;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, y + 72);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '17px Georgia, serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 116 + i * 28);
  });
  ctx.textAlign = 'left';
}

export function draw(renderer, state, screen, best, aimWorld) {
  const { ctx } = renderer;
  const time = state.time;
  const cam = cameraOf(state);
  // On the title and game-over screens the panel sits in the middle, so the
  // camera steps aside and the galleon stays visible beside it.
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) cam.x -= 380;

  drawSea(ctx, cam, time);
  drawSun(ctx, time);
  // Compass rose painted on the chart itself, north-west of the player.
  drawCompassRose(ctx, state.player.x - cam.x - 480, state.player.y - cam.y - 240, 54, time);

  for (const island of state.islands) drawIsland(ctx, island, cam, time);
  for (const port of state.ports) drawPort(ctx, port, cam, time);
  for (const chest of state.treasures) drawTreasure(ctx, chest, cam, time);

  drawWake(ctx, state.player.trail.map((p) => ({ x: p.x - cam.x, y: p.y - cam.y })));
  for (const enemy of state.enemies) {
    drawWake(ctx, enemy.trail.map((p) => ({ x: p.x - cam.x, y: p.y - cam.y })));
  }

  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawAimArc(ctx, state, cam, aimWorld);
  drawBallsAndSplashes(ctx, state, cam);

  for (const enemy of state.enemies) {
    drawShip(ctx, { x: enemy.x - cam.x, y: enemy.y - cam.y, heading: enemy.heading, speed: enemy.speed }, 'brig', time);
    // Hull pips above a brig.
    const ex = enemy.x - cam.x;
    const ey = enemy.y - cam.y - 44;
    for (let i = 0; i < ENEMY.hullMax; i += 1) {
      ctx.fillStyle = i < enemy.hull ? PALETTE.danger : 'rgba(217, 79, 61, 0.3)';
      ctx.beginPath();
      ctx.arc(ex - 12 + i * 12, ey, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (enemy.chase) {
      ctx.fillStyle = 'rgba(217, 79, 61, 0.95)';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', ex, ey - 10);
      ctx.textAlign = 'left';
    }
  }
  drawShip(ctx, { x: state.player.x - cam.x, y: state.player.y - cam.y, heading: state.player.heading, speed: state.player.speed }, 'galleon', time);

  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state, time);

  if (screen === SCREEN_TITLE) {
    overlay(ctx, 'BLACKTIDE', [
      'A pirate game of wind, cargo and cannon.',
      'Sail the charted sea. Trade cargo between ports,',
      'hire crew to reload faster, and sink the brigs',
      'that hunt you — but mind the wind: beat into it',
      'and you crawl; run with it and you fly.',
      '',
      `Best gold yet: ${best}`,
      'Press SPACE or click to set sail',
    ], '#7a4a12');
  } else if (screen === SCREEN_PAUSED) {
    overlay(ctx, 'BECALMED', [
      'The ship waits, sails slack, while you think.',
      'Press P or SPACE to catch the wind again.',
    ]);
  } else if (screen === SCREEN_OVER) {
    overlay(ctx, 'THE TIDE TOOK YOU', [
      `Gold hauled: ${state.goldEarned}      Brigs sunk: ${state.sunk}`,
      `Final score: ${scoreOf(state)}      Best gold: ${Math.max(best, state.goldEarned)}`,
      '',
      'Press R or SPACE to sail again.',
    ], PALETTE.danger);
  }
}
