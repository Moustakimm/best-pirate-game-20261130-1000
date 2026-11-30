// The wind: a direction and a strength that wander slowly, so a course that was
// fast ten seconds ago can turn into a hard beat to windward. The wind blows
// *toward* `dir`, and `speed` is 0..1.
import { WIND } from './config.js';

export function createWind(random) {
  const wind = {
    dir: random.angle(),
    speed: random.range(0.45, 0.8),
    targetDir: 0,
    targetSpeed: 0.6,
    timer: WIND.changeEvery,
  };
  wind.targetDir = wind.dir;
  wind.targetSpeed = wind.speed;
  return wind;
}

/** Drift the wind toward its target; pick a new target when the timer runs out. */
export function updateWind(wind, dt, random) {
  wind.timer -= dt;
  if (wind.timer <= 0) {
    wind.timer = WIND.changeEvery * random.range(0.7, 1.3);
    wind.targetDir = wind.dir + random.range(-1.1, 1.1);
    wind.targetSpeed = random.range(WIND.speedMin, WIND.speedMax);
  }
  const ease = 1 - Math.exp(-dt * 0.25);
  let diff = wind.targetDir - wind.dir;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  wind.dir += diff * ease;
  wind.speed += (wind.targetSpeed - wind.speed) * ease;
}

/** Knots for the HUD: a light breeze is ~6, a fresh gale ~18. */
export function windKnots(wind) {
  return Math.round(4 + wind.speed * 14);
}
