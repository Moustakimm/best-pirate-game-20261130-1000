// How the ships look: the player's galleon and the enemy brig, drawn as canvas
// silhouettes you can tell apart at a glance — three masts and cream sails
// against two masts and red sails — bobbing on the swell.
import { PALETTE } from './config.js';

function sail(ctx, x, y, w, h, billow, colour, shade) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h / 2);
  ctx.quadraticCurveTo(x - w / 2 + billow, y, x - w / 2, y - h / 2);
  ctx.lineTo(x + w / 2, y - h / 2);
  ctx.quadraticCurveTo(x + w / 2 + billow, y, x + w / 2, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = shade;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - h / 2);
  ctx.lineTo(x, y + h / 2);
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.stroke();
}

/**
 * Draw a ship at (`ship.x`, `ship.y`) facing `ship.heading`, heeled a little by
 * the wind and bobbing with `time`. `kind` is 'galleon' or 'brig'.
 */
export function drawShip(ctx, ship, kind, time) {
  const bob = Math.sin(time * 1.6 + ship.x * 0.01 + ship.y * 0.013) * 2;
  const heel = Math.sin(time * 0.9 + ship.x * 0.004) * 0.03;
  const big = kind === 'galleon';
  const hullColour = big ? PALETTE.hull : PALETTE.enemyHull;
  const hullDark = big ? PALETTE.hullDark : '#241a28';
  const sailColour = big ? PALETTE.sail : PALETTE.enemySail;
  const sailShade = big ? PALETTE.sailShade : '#8e2f26';
  const length = big ? 64 : 50;
  const beam = big ? 20 : 16;

  ctx.save();
  ctx.translate(ship.x, ship.y + bob);
  ctx.rotate(ship.heading + Math.PI / 2 + heel);

  // Wake and shadow on the water.
  ctx.fillStyle = 'rgba(6, 24, 44, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, length / 2 + 4, beam / 2 + 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hull, pointed at the bow, high stern castle at the back.
  ctx.fillStyle = hullColour;
  ctx.beginPath();
  ctx.moveTo(0, -length / 2);
  ctx.quadraticCurveTo(beam / 2 + 4, -length / 4, beam / 2, 0);
  ctx.lineTo(beam / 2, length / 4);
  ctx.quadraticCurveTo(beam / 2, length / 2, 0, length / 2);
  ctx.quadraticCurveTo(-beam / 2, length / 2, -beam / 2, length / 4);
  ctx.lineTo(-beam / 2, 0);
  ctx.quadraticCurveTo(-beam / 2 - 4, -length / 4, 0, -length / 2);
  ctx.fill();
  ctx.fillStyle = hullDark;
  ctx.fillRect(-beam / 2 + 2, length / 4 - 2, beam - 4, 8);
  // Gun ports along the side.
  ctx.fillStyle = '#1c1208';
  for (let i = -1; i <= 1; i += 1) {
    ctx.fillRect(-beam / 2 - 1, i * 12 - 2, 3, 4);
    ctx.fillRect(beam / 2 - 2, i * 12 - 2, 3, 4);
  }
  // Figurehead glint at the bow.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(0, -length / 2 - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Masts and sails: three for a galleon, two for a brig.
  const masts = big ? [-20, 0, 20] : [-12, 12];
  const widths = big ? [30, 36, 26] : [28, 24];
  const heights = big ? [26, 32, 22] : [26, 22];
  for (let i = 0; i < masts.length; i += 1) {
    const my = masts[i];
    ctx.strokeStyle = '#2e1c0d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, my - heights[i] - 6);
    ctx.lineTo(0, my + 6);
    ctx.stroke();
    const billow = Math.sin(time * 2.2 + i * 1.7) * 4;
    sail(ctx, 0, my - 4, widths[i], heights[i], billow, sailColour, sailShade);
    // Pennant on the tallest mast.
    if (i === 1) {
      ctx.fillStyle = big ? PALETTE.gold : PALETTE.enemySail;
      ctx.beginPath();
      ctx.moveTo(0, my - heights[i] - 6);
      ctx.lineTo(10, my - heights[i] - 3);
      ctx.lineTo(0, my - heights[i]);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A short white wake trail behind a moving ship. */
export function drawWake(ctx, trail) {
  ctx.strokeStyle = 'rgba(191, 230, 239, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < trail.length; i += 1) {
    const p = trail[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}
