// The world: the sea, its islands and ports, its treasure and its brigs, and the
// rules that move them. One fixed step advances everything — the player's ship,
// the wind, the enemy brigs, the cannonballs — and reports what happened.
import { ENEMY, PALETTE, PLAYER, WORLD, windFactor } from './config.js';
import { createWind, updateWind } from './wind.js';
import { fireBroadside, updateBalls, updateSplashes } from './cannons.js';

export const EVENT_HIT = 1;
export const EVENT_SUNK = 2;
export const EVENT_OVER = 4;
export const EVENT_TREASURE = 8;
export const EVENT_TRADE = 16;

const PORTS = [
  { name: 'Saltwind Port', angle: -2.4, dist: 1900, buy: 12, sell: 15, mult: 1.0 },
  { name: 'Coral Cay', angle: -0.5, dist: 2100, buy: 10, sell: 24, mult: 1.0 },
  { name: "Rumrunner's Rest", angle: 0.9, dist: 1800, buy: 16, sell: 19, mult: 1.0 },
  { name: 'Blacktide Haven', angle: 2.5, dist: 2000, buy: 8, sell: 13, mult: 1.0 },
];

function islandAt(random, angle, dist, radius) {
  return {
    x: Math.cos(angle) * dist + random.range(-120, 120),
    y: Math.sin(angle) * dist + random.range(-120, 120),
    r: radius,
    palms: Math.floor(random.range(3, 7)),
    seed: random.range(0, 100),
  };
}

export function createWorld(random) {
  const world = {
    random,
    time: 0,
    wind: createWind(random),
    islands: [],
    ports: [],
    treasures: [],
    enemies: [],
    balls: [],
    splashes: [],
    messages: [],
    player: null,
    sunk: 0,
    goldEarned: 0,
    over: false,
  };
  resetWorld(world);
  return world;
}

function resetWorld(world) {
  const random = world.random;
  world.time = 0;
  world.islands = [];
  world.ports = [];
  world.treasures = [];
  world.enemies = [];
  world.balls = [];
  world.splashes = [];
  world.messages = [];
  world.sunk = 0;
  world.goldEarned = 0;
  world.over = false;

  // Islands in every direction, so the sea is worth exploring all round.
  const islandSpots = [
    { angle: -2.4, dist: 1900, r: 150 },
    { angle: -0.5, dist: 2100, r: 120 },
    { angle: 0.9, dist: 1800, r: 170 },
    { angle: 2.5, dist: 2000, r: 130 },
    { angle: -1.5, dist: 1100, r: 90 },
    { angle: 1.9, dist: 1200, r: 80 },
    { angle: 0.2, dist: 2600, r: 110 },
    { angle: -2.9, dist: 2500, r: 100 },
  ];
  for (const spot of islandSpots) world.islands.push(islandAt(random, spot.angle, spot.dist, spot.r));

  world.ports = PORTS.map((port, i) => ({
    ...port,
    x: world.islands[i].x,
    y: world.islands[i].y,
    r: world.islands[i].r,
  }));

  for (let i = 0; i < 6; i += 1) {
    world.treasures.push({
      x: random.range(-2400, 2400),
      y: random.range(-2400, 2400),
      bob: random.range(0, Math.PI * 2),
      taken: false,
    });
  }

  world.player = {
    x: 0,
    y: 600,
    heading: -Math.PI / 2,
    speed: 0,
    sail: 0.6,
    hull: PLAYER.hullMax,
    gold: PLAYER.goldStart,
    crew: PLAYER.crewStart,
    cargo: 4,
    reload: 0,
    trail: [],
    docked: null,
  };

  for (let i = 0; i < 4; i += 1) world.enemies.push(spawnBrig(world, true));
}

function spawnBrig(world, initial) {
  const random = world.random;
  const angle = random.angle();
  const dist = initial ? random.range(900, 1600) : random.range(1800, 2400);
  return {
    x: world.player.x + Math.cos(angle) * dist,
    y: world.player.y + Math.sin(angle) * dist,
    heading: random.angle(),
    speed: 0,
    hull: ENEMY.hullMax,
    reload: random.range(1, 3),
    waypoint: { x: random.range(-2000, 2000), y: random.range(-2000, 2000) },
    chase: false,
    trail: [],
  };
}

export function reset(world) {
  resetWorld(world);
}

function pushOutOfIslands(ship, islands, radius) {
  for (const island of islands) {
    const dx = ship.x - island.x;
    const dy = ship.y - island.y;
    const dist = Math.hypot(dx, dy);
    const min = island.r + radius;
    if (dist < min && dist > 0.01) {
      ship.x = island.x + (dx / dist) * min;
      ship.y = island.y + (dy / dist) * min;
      ship.speed *= 0.6;
    }
  }
}

function addMessage(world, text) {
  world.messages.push({ text, age: 0 });
  if (world.messages.length > 3) world.messages.shift();
}

function trade(world, action) {
  const player = world.player;
  const port = player.docked;
  if (!port) return 0;
  if (action === 1 && player.cargo < PLAYER.cargoCap && player.gold >= port.buy) {
    player.cargo += 1;
    player.gold -= port.buy;
    addMessage(world, `Bought 1 cargo at ${port.name} for ${port.buy} gold.`);
    return EVENT_TRADE;
  }
  if (action === 2 && player.cargo > 0) {
    player.gold += port.sell;
    player.goldEarned += port.sell;
    player.cargo -= 1;
    addMessage(world, `Sold 1 cargo at ${port.name} for ${port.sell} gold.`);
    return EVENT_TRADE;
  }
  if (action === 3 && player.crew < PLAYER.crewMax && player.gold >= 15) {
    player.crew += 1;
    player.gold -= 15;
    addMessage(world, `A new hand joins the crew. Reloads are faster now.`);
    return EVENT_TRADE;
  }
  if (action === 4 && player.hull < PLAYER.hullMax && player.gold >= 5) {
    const cost = Math.min(player.gold, Math.ceil((PLAYER.hullMax - player.hull) / 2));
    player.hull = Math.min(PLAYER.hullMax, player.hull + cost * 2);
    player.gold -= cost;
    addMessage(world, `Shipwrights patch the hull for ${cost} gold.`);
    return EVENT_TRADE;
  }
  return 0;
}

function reloadTime(player) {
  return PLAYER.reloadBase * (1 - 0.5 * (player.crew / PLAYER.crewMax));
}

function stepEnemy(world, enemy, dt) {
  const player = world.player;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  enemy.chase = dist < ENEMY.aggro && !player.docked;
  // A brig never rams: inside 110 it sheers away and circles instead.
  const target = enemy.chase
    ? dist < 110
      ? { x: enemy.x - dx, y: enemy.y - dy }
      : { x: player.x, y: player.y }
    : enemy.waypoint;
  const want = Math.atan2(target.y - enemy.y, target.x - enemy.x);
  let diff = want - enemy.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  enemy.heading += Math.max(-ENEMY.turnRate * dt, Math.min(ENEMY.turnRate * dt, diff));
  if (!enemy.chase && dist < 60) {
    enemy.waypoint = { x: world.random.range(-2000, 2000), y: world.random.range(-2000, 2000) };
  }
  const speedTarget = ENEMY.maxSpeed * windFactor(enemy.heading, world.wind.dir, world.wind.speed);
  enemy.speed += (speedTarget - enemy.speed) * Math.min(1, dt * 0.8);
  enemy.x += Math.cos(enemy.heading) * enemy.speed * dt;
  enemy.y += Math.sin(enemy.heading) * enemy.speed * dt;
  enemy.x = Math.max(-WORLD.half, Math.min(WORLD.half, enemy.x));
  enemy.y = Math.max(-WORLD.half, Math.min(WORLD.half, enemy.y));
  pushOutOfIslands(enemy, world.islands, ENEMY.radius);

  enemy.reload -= dt;
  if (enemy.chase && dist < ENEMY.range && enemy.reload <= 0) {
    // Fire a broadside at the player when roughly broadside-on.
    const broad = Math.abs(Math.sin(want - enemy.heading));
    if (broad > 0.45) {
      fireBroadside(world.balls, enemy, player.x, player.y, 'enemy', world.random);
      enemy.reload = ENEMY.reload * world.random.range(0.9, 1.2);
    }
  }
  enemy.trail.push({ x: enemy.x, y: enemy.y });
  if (enemy.trail.length > 26) enemy.trail.shift();
}

/**
 * Advance the world one fixed step. `helm` -1..1, `trim` -1..1, `fire` a boolean,
 * `aim` the world point the cannons point at, `tradeAction` 1-4 while docked,
 * `dock` true when E was pressed. Returns event flags.
 */
export function stepWorld(world, dt, helm, trim, fire, aim, tradeAction, dock) {
  if (world.over) return 0;
  let events = 0;
  world.time += dt;
  updateWind(world.wind, dt, world.random);
  const player = world.player;

  if (player.docked) {
    events |= trade(world, tradeAction);
    if (dock || trim !== 0) {
      addMessage(world, `Cast off from ${player.docked.name}.`);
      player.docked = null;
    }
    player.speed = 0;
  } else {
    player.sail = Math.max(0.15, Math.min(1, player.sail + trim * dt * 0.5));
    const turnScale = 0.35 + 0.65 * (player.speed / PLAYER.maxSpeed);
    player.heading += helm * PLAYER.turnRate * turnScale * dt;
    const cargoSlow = 1 - 0.28 * (player.cargo / PLAYER.cargoCap);
    const target = player.sail * PLAYER.maxSpeed * windFactor(player.heading, world.wind.dir, world.wind.speed) * cargoSlow;
    player.speed += (target - player.speed) * Math.min(1, dt * 0.7);
    player.x += Math.cos(player.heading) * player.speed * dt;
    player.y += Math.sin(player.heading) * player.speed * dt;
    player.x = Math.max(-WORLD.half, Math.min(WORLD.half, player.x));
    player.y = Math.max(-WORLD.half, Math.min(WORLD.half, player.y));
    pushOutOfIslands(player, world.islands, PLAYER.radius);

    player.reload -= dt;
    if (fire && player.reload <= 0 && aim) {
      if (fireBroadside(world.balls, player, aim.x, aim.y, 'player', world.random)) {
        player.reload = reloadTime(player);
      }
    }

    // Docking: slow beside a port and press E.
    if (dock) {
      for (const port of world.ports) {
        const d = Math.hypot(player.x - port.x, player.y - port.y);
        if (d < port.r + 120 && player.speed < 60) {
          player.docked = port;
          player.speed = 0;
          addMessage(world, `Docked at ${port.name}. Trade with keys 1-4, E to cast off.`);
          break;
        }
      }
    }

    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 30) player.trail.shift();

    // Treasure: sail over a floating chest to haul it aboard.
    for (const chest of world.treasures) {
      if (chest.taken) continue;
      if (Math.hypot(player.x - chest.x, player.y - chest.y) < 40) {
        chest.taken = true;
        const haul = 25;
        player.gold += haul;
        world.goldEarned += haul;
        addMessage(world, `Treasure hauled aboard! +${haul} gold.`);
        events |= EVENT_TREASURE;
      }
    }
  }

  for (const enemy of world.enemies) stepEnemy(world, enemy, dt);

  // Hulls never overlap: push a brig clear of the galleon.
  for (const enemy of world.enemies) {
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER.radius + ENEMY.radius + 6;
    if (d < min && d > 0.01) {
      enemy.x = player.x + (dx / d) * min;
      enemy.y = player.y + (dy / d) * min;
    }
  }

  const landed = updateBalls(world.balls, world.splashes, dt);
  for (const hit of landed) {
    if (hit.owner === 'player') {
      for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = world.enemies[i];
        if (Math.hypot(hit.x - enemy.x, hit.y - enemy.y) < ENEMY.radius + 14) {
          enemy.hull -= 1;
          if (enemy.hull <= 0) {
            world.enemies.splice(i, 1);
            world.sunk += 1;
            player.gold += ENEMY.bounty;
            world.goldEarned += ENEMY.bounty;
            addMessage(world, `Brig sunk! +${ENEMY.bounty} gold bounty.`);
            events |= EVENT_SUNK;
            world.enemies.push(spawnBrig(world, false));
          }
          break;
        }
      }
    } else if (Math.hypot(hit.x - player.x, hit.y - player.y) < PLAYER.radius + 12 && !player.docked) {
      player.hull -= 8;
      events |= EVENT_HIT;
      if (player.hull <= 0) {
        player.hull = 0;
        world.over = true;
        events |= EVENT_OVER;
      }
    }
  }
  updateSplashes(world.splashes, dt);

  for (let i = world.messages.length - 1; i >= 0; i -= 1) {
    world.messages[i].age += dt;
    if (world.messages[i].age > 5) world.messages.splice(i, 1);
  }
  return events;
}

/** Gold, bounty and sinkings together: the score the game-over screen shows. */
export function scoreOf(world) {
  return world.goldEarned + world.sunk * 150;
}

/** The nearest port the player could dock at, or null. */
export function nearPort(world) {
  const player = world.player;
  for (const port of world.ports) {
    if (Math.hypot(player.x - port.x, player.y - port.y) < port.r + 120) return port;
  }
  return null;
}

export { PALETTE };
