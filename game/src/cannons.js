// Cannon fire: a broadside of balls that arc through the air, splash where they
// land, and kick the firing ship back. A ball has a height above the water that
// follows a parabola, so the arc is visible both in flight and as a preview.
import { PLAYER } from './config.js';

const FLIGHT_TIME = 0.85; // seconds from muzzle to splash at full range
const ARC_HEIGHT = 46; // pixels of height at the top of the arc

/** The dashed line the helm sees before firing: muzzle to target, arched. */
export function arcPoints(fromX, fromY, toX, toY, steps = 24) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = fromX + (toX - fromX) * t;
    const y = fromY + (toY - fromY) * t;
    const h = ARC_HEIGHT * 4 * t * (1 - t);
    points.push({ x, y, h });
  }
  return points;
}

/**
 * Fire a broadside from `ship` toward (`toX`, `toY`): three balls from the side
 * of the ship that faces the target, spread along the hull. Returns false when
 * the target is out of range.
 */
export function fireBroadside(balls, ship, toX, toY, owner, random) {
  const dx = toX - ship.x;
  const dy = toY - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist > PLAYER.cannonRange || dist < 30) return false;
  const side = Math.sign(dx * Math.cos(ship.heading + Math.PI / 2) + dy * Math.sin(ship.heading + Math.PI / 2)) || 1;
  const nx = Math.cos(ship.heading + Math.PI / 2) * side;
  const ny = Math.sin(ship.heading + Math.PI / 2) * side;
  const along = 16;
  for (let i = -1; i <= 1; i += 1) {
    const mx = ship.x + nx * 14 + Math.cos(ship.heading) * along * i;
    const my = ship.y + ny * 14 + Math.sin(ship.heading) * along * i;
    const flight = FLIGHT_TIME * (0.7 + 0.3 * (dist / PLAYER.cannonRange));
    balls.push({
      x: mx,
      y: my,
      fromX: mx,
      fromY: my,
      toX: toX + (i * 14 * (dy / dist) + (random.next() - 0.5) * 24),
      toY: toY + (-i * 14 * (dx / dist) + (random.next() - 0.5) * 24),
      t: 0,
      flight,
      owner,
    });
  }
  // Recoil: the broadside shoves the ship away from the firing side.
  ship.x -= nx * 3;
  ship.y -= ny * 3;
  ship.speed = Math.max(0, ship.speed - 6);
  return true;
}

/** Advance every ball; on landing, leave a splash and report the hit point. */
export function updateBalls(balls, splashes, dt) {
  const landed = [];
  for (let i = balls.length - 1; i >= 0; i -= 1) {
    const ball = balls[i];
    ball.t += dt / ball.flight;
    if (ball.t >= 1) {
      const x = ball.toX;
      const y = ball.toY;
      balls.splice(i, 1);
      splashes.push({ x, y, r: 4, age: 0, life: 0.7 });
      landed.push({ x, y, owner: ball.owner });
    } else {
      const t = ball.t;
      ball.x = ball.fromX + (ball.toX - ball.fromX) * t;
      ball.y = ball.fromY + (ball.toY - ball.fromY) * t;
      ball.h = ARC_HEIGHT * 4 * t * (1 - t);
    }
  }
  return landed;
}

export function updateSplashes(splashes, dt) {
  for (let i = splashes.length - 1; i >= 0; i -= 1) {
    const splash = splashes[i];
    splash.age += dt;
    splash.r = 4 + splash.age * 46;
    if (splash.age >= splash.life) splashes.splice(i, 1);
  }
}
