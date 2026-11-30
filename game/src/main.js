// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the sea. ?shot=start|play|battle|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SUNK, EVENT_TRADE, EVENT_TREASURE, reset, scoreOf, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_DOCK, ACTION_FIRE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, draw, screenToWorld, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    draw(renderer, world, scene.screen, scene.best, scene.aim);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    reset(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Sail with the wind, trade cargo, sink brigs.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.goldEarned > best) {
      best = world.goldEarned;
      saveBest(best);
    }
    announce(`Game over. Score ${scoreOf(world)}. Best gold ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions.bits & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions.bits & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions.bits & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      stepWorld(world, STEP, 0, 1, false, null, 0, false);
      return;
    }
    const mouse = input.aim();
    const aimWorld = screenToWorld(world, mouse.x, mouse.y);
    const events = stepWorld(
      world,
      STEP,
      input.helm(),
      input.trim(),
      Boolean(actions.bits & ACTION_FIRE) || mouse.down,
      aimWorld,
      actions.trade,
      Boolean(actions.bits & ACTION_DOCK),
    );
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_SUNK) announce(`Brig sunk! Score ${scoreOf(world)}.`);
    else if (events & EVENT_TREASURE) announce('Treasure hauled aboard!');
    else if (events & EVENT_TRADE) announce('Trade done.');
    else if (events & EVENT_HIT) announce(`Hit! Hull ${Math.ceil(world.player.hull)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const mouse = input.aim();
    draw(renderer, world, screen, best, screen === SCREEN_PLAY ? screenToWorld(world, mouse.x, mouse.y) : null);
  }

  // Leaving the tab pauses a running game rather than letting brigs fire unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Blacktide. Press Space or click to set sail.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
