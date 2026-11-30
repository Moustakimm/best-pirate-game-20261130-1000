// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, reset, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const BATTLE_SECONDS = 40;
const END_LIMIT_SECONDS = 600;

/**
 * Steer the galleon toward the nearest brig and fire when the cannons are
 * loaded and the enemy is in range; chase treasure when no brig is near.
 * `reckless` looks less far ahead, so the end scene's pilot gets caught out.
 */
function autopilot(world) {
  const player = world.player;
  let target = null;
  let best = Infinity;
  for (const enemy of world.enemies) {
    const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (d < best) {
      best = d;
      target = enemy;
    }
  }
  if (!target || best > 900) {
    for (const chest of world.treasures) {
      if (chest.taken) continue;
      const d = Math.hypot(chest.x - player.x, chest.y - player.y);
      if (d < best) {
        best = d;
        target = chest;
      }
    }
  }
  if (!target) return { helm: 0, trim: 0, fire: false, aim: null };
  const isBrig = target.hull !== undefined;
  // Circle a brig at cannon range instead of sailing into it, so the broadside
  // arc stays drawn on the water and the ships stay distinguishable.
  const want = isBrig && best < 240
    ? Math.atan2(target.y - player.y, target.x - player.x) + Math.PI / 2
    : Math.atan2(target.y - player.y, target.x - player.x);
  let diff = want - player.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const helm = diff > 0.15 ? 1 : diff < -0.15 ? -1 : 0;
  const trim = isBrig && best < 240 ? 0 : player.sail < 0.9 ? 1 : 0;
  const fire = isBrig && best < 480 && best > 90 && player.reload <= 0;
  return { helm, trim, fire, aim: { x: target.x, y: target.y } };
}

/**
 * Set `world` to the named scene and return the screen to draw, the best gold
 * to show, and the aim point that draws the cannon arc over the scene.
 */
export function stageShot(name, world) {
  reset(world);
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, STEP, 0, 1, false, null, 0, false);
    return { screen: SCREEN_TITLE, best: 0, aim: null };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'battle' ? BATTLE_SECONDS : PLAY_SECONDS;
  let aim = null;
  for (let i = 0; i < limit / STEP; i += 1) {
    const pilot = autopilot(world);
    aim = pilot.aim;
    const events = stepWorld(world, STEP, pilot.helm, pilot.trim, pilot.fire, pilot.aim, 0, false);
    if (name === 'end') {
      // The end scene's pilot sails straight at the brigs and never turns away,
      // so the sea eventually takes the ship.
      if (events & EVENT_OVER) break;
    }
    if (name === 'battle' && world.time > 10) {
      // Stop on a hot frame: cannonballs in the air and a brig inside range,
      // so the battle shot shows a fight, not empty sea after one.
      const nearBrig = world.enemies.some((e) => Math.hypot(e.x - world.player.x, e.y - world.player.y) < 480);
      if (nearBrig && world.balls.length >= 2) break;
    }
  }
  if (name === 'end' && !world.over) {
    // A lucky pilot that never sank: the tide takes the ship anyway, for the
    // game-over frame, with the gold it hauled shown as the score.
    world.player.hull = 0;
    world.over = true;
  }
  const over = world.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? world.goldEarned : 0, aim };
}
