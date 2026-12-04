// Starfall Prospector's rules and state, with no drawing and no browser in it: the ship and
// its fuel and hull, the six planets on their orbits, the asteroid field, the hidden anomalies,
// the fuel pods, scanning, docking, mining and the discovery log. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens. Nothing here allocates after createWorld returns.

import { ANOMALIES, ASTEROIDS, FIELD, FUEL_PODS, GOAL, HOME, MISSION_SECONDS, PLANETS, SCAN, SHIP, STAR } from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_CHART = 2;
export const EVENT_SURVEY = 4;
export const EVENT_MINE = 8;
export const EVENT_HIT = 16;
export const EVENT_REFUEL = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;

const TWO_PI = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Shortest signed turn from `from` to `to`, in (-PI, PI]. */
function turnTowards(from, to) {
  let diff = (to - from) % TWO_PI;
  if (diff > Math.PI) diff -= TWO_PI;
  if (diff < -Math.PI) diff += TWO_PI;
  return diff;
}

export function createWorld(random) {
  const ship = { x: HOME.x, y: HOME.y - 52, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: 100, hull: 100, invulnerable: 0 };
  const planets = PLANETS.map((def) => ({ ...def, x: 0, y: 0, charted: false, docked: 0 }));
  const anomalies = ANOMALIES.map((def) => ({ ...def, x: 0, y: 0, revealed: false, surveyed: false }));
  const asteroids = [];
  for (let index = 0; index < ASTEROIDS.count; index += 1) {
    const verts = [];
    const points = 7 + Math.floor(random() * 4);
    for (let v = 0; v < points; v += 1) verts.push(0.72 + random() * 0.5);
    asteroids.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 0, spin: 0, angle: 0, verts, ore: ASTEROIDS.ore, active: true });
  }
  const pods = FUEL_PODS.map((pod) => ({ ...pod, taken: false }));
  const scan = { x: 0, y: 0, radius: 0, age: 0, active: false };
  const floaters = [];
  for (let index = 0; index < 12; index += 1) floaters.push({ x: 0, y: 0, text: '', color: '#fff', age: 9, life: 1.4, active: false });
  const log = [];
  const state = {
    ship, planets, asteroids, anomalies, pods, scan, floaters, log,
    ore: 0, data: 0, charted: 0, surveyed: 0, mined: 0,
    elapsed: 0, timeLeft: MISSION_SECONDS, scanCooldown: 0,
    reason: '', won: false, over: false,
  };

  function pushLog(text) {
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    const stamp = `T+${minutes}:${String(seconds).padStart(2, '0')}`;
    log.push({ time: stamp, text });
    if (log.length > 9) log.splice(0, log.length - 9);
  }

  function floater(x, y, text, color) {
    for (const item of floaters) {
      if (item.active) continue;
      item.active = true;
      item.x = x;
      item.y = y;
      item.text = text;
      item.color = color;
      item.age = 0;
      return;
    }
  }

  function placeWorld() {
    // Anomalies hide in the far half of the map, spread apart from each other.
    for (const site of anomalies) {
      let x = 0;
      let y = 0;
      let ok = false;
      while (!ok) {
        x = range(random, 760, 1220);
        y = range(random, 110, 660);
        // Keep a site's label clear of the discovery log panel (top right): a site in
        // the panel's band has to sit left of it.
        ok = distance(x, y, STAR.x, STAR.y) > 220 && !(x > 900 && y < 380);
        for (const other of anomalies) {
          if (other.x !== 0 && distance(x, y, other.x, other.y) < 150) ok = false;
        }
      }
      site.x = x;
      site.y = y;
      site.revealed = false;
      site.surveyed = false;
    }
    // Asteroids drift through the same far half, clear of the star and home.
    for (const rock of asteroids) {
      let x = 0;
      let y = 0;
      let ok = false;
      while (!ok) {
        x = range(random, 600, 1240);
        y = range(random, 100, 680);
        ok = distance(x, y, STAR.x, STAR.y) > 130 && distance(x, y, HOME.x, HOME.y) > 80;
      }
      rock.x = x;
      rock.y = y;
      rock.vx = range(random, -5, 5);
      rock.vy = range(random, -5, 5);
      rock.radius = range(random, ASTEROIDS.minRadius, ASTEROIDS.maxRadius);
      rock.spin = range(random, -0.5, 0.5);
      rock.angle = range(random, 0, TWO_PI);
      rock.ore = ASTEROIDS.ore;
      rock.active = true;
    }
  }

  function reset() {
    ship.x = HOME.x;
    ship.y = HOME.y - 52;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = 100;
    ship.hull = 100;
    ship.invulnerable = 0;
    for (const planet of planets) {
      planet.charted = false;
      planet.docked = 0;
    }
    for (const pod of pods) pod.taken = false;
    scan.active = false;
    for (const item of floaters) item.active = false;
    log.length = 0;
    state.ore = 0;
    state.data = 0;
    state.charted = 0;
    state.surveyed = 0;
    state.mined = 0;
    state.elapsed = 0;
    state.timeLeft = MISSION_SECONDS;
    state.scanCooldown = 0;
    state.reason = '';
    state.won = false;
    state.over = false;
    placeWorld();
    pushLog('Expedition launched from Home Station.');
    pushLog('Chart 6 planets. Bring home 120 ore and 60 data.');
  }

  function movePlanets(dt) {
    for (const planet of planets) {
      planet.angle += planet.speed * dt;
      planet.x = STAR.x + Math.cos(planet.angle) * planet.orbit;
      planet.y = STAR.y + Math.sin(planet.angle) * planet.orbit * 0.82;
    }
  }

  function flyShip(dt, control) {
    // Mouse steering: turn toward the cursor and thrust when roughly facing it.
    let thrusting = false;
    if (control.steer && control.steer.active) {
      const want = Math.atan2(control.steer.y - ship.y, control.steer.x - ship.x);
      const diff = turnTowards(ship.angle, want);
      const turn = Math.max(-SHIP.turnSpeed * dt, Math.min(SHIP.turnSpeed * dt, diff));
      ship.angle += turn;
      const far = distance(ship.x, ship.y, control.steer.x, control.steer.y) > 44;
      if (far && Math.abs(turnTowards(ship.angle, want)) < 0.6) thrusting = true;
    } else {
      ship.angle += control.turn * SHIP.turnSpeed * dt;
      thrusting = control.thrust === 1;
    }
    if (control.brake === 1) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 4) {
        ship.vx -= (ship.vx / speed) * SHIP.brake * dt;
        ship.vy -= (ship.vy / speed) * SHIP.brake * dt;
      } else {
        ship.vx = 0;
        ship.vy = 0;
      }
    }
    if (thrusting && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * dt);
    }
    const keep = Math.pow(SHIP.drag, dt);
    ship.vx *= keep;
    ship.vy *= keep;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The map's edge is a soft wall: bounce back in, gently. The top edge sits below
    // the HUD and the objective line, so the ship is never hidden behind them.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 96) { ship.y = 96; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    return thrusting;
  }

  function fireScan() {
    if (state.scanCooldown > 0 || ship.fuel < SHIP.scanCost) return 0;
    state.scanCooldown = SCAN.cooldown;
    ship.fuel -= SHIP.scanCost;
    scan.x = ship.x;
    scan.y = ship.y;
    scan.radius = 0;
    scan.age = 0;
    scan.active = true;
    let found = 0;
    for (const site of anomalies) {
      if (!site.revealed && distance(ship.x, ship.y, site.x, site.y) <= SCAN.radius) {
        site.revealed = true;
        found += 1;
        state.data += SCAN.revealData;
        floater(site.x, site.y - 24, `+${SCAN.revealData} DATA`, '#7cc4ff');
        pushLog(`Scan found ${site.name} — ${site.blurb}.`);
      }
    }
    if (found === 0) {
      // One quiet line, not one per pulse: the log is a record of discoveries, not of static.
      const last = log[log.length - 1];
      if (!last || last.text !== 'Scan pulse: nothing new in range.') pushLog('Scan pulse: nothing new in range.');
    }
    return EVENT_SCAN;
  }

  function dock() {
    // Home Station: a full refuel and a hull patch, whenever the ship is alongside.
    if (distance(ship.x, ship.y, HOME.x, HOME.y) < HOME.radius + 44) {
      const needed = 100 - ship.fuel;
      const patched = Math.min(HOME.repair, 100 - ship.hull);
      ship.fuel = 100;
      ship.hull = Math.min(100, ship.hull + HOME.repair);
      floater(HOME.x, HOME.y - 40, 'REFUELLED', '#4fc3f7');
      pushLog(`Docked at Home Station — tanks full${patched > 0 ? `, hull +${patched}` : ''}.`);
      return EVENT_REFUEL;
    }
    for (const planet of planets) {
      if (planet.docked > 0) continue;
      if (distance(ship.x, ship.y, planet.x, planet.y) > planet.radius + 46) continue;
      planet.docked = 2;
      if (!planet.charted) {
        planet.charted = true;
        state.charted += 1;
        state.ore += planet.ore;
        state.data += planet.data;
        ship.fuel = Math.min(100, ship.fuel + planet.fuel);
        floater(planet.x, planet.y - planet.radius - 14, `CHARTED +${planet.ore} ORE +${planet.data} DATA`, '#ffe9a8');
        pushLog(`Charted ${planet.name} (${planet.kind}) — ${planet.blurb}. +${planet.ore} ore, +${planet.data} data, +${planet.fuel} fuel.`);
        return EVENT_CHART;
      }
      ship.fuel = Math.min(100, ship.fuel + 10);
      pushLog(`Topped up at ${planet.name} (+10 fuel).`);
      return EVENT_REFUEL;
    }
    for (const site of anomalies) {
      if (!site.revealed || site.surveyed) continue;
      if (distance(ship.x, ship.y, site.x, site.y) > 70) continue;
      site.surveyed = true;
      state.surveyed += 1;
      state.data += site.data;
      floater(site.x, site.y - 24, `SURVEYED +${site.data} DATA`, '#7cc4ff');
      pushLog(`Surveyed ${site.name} — ${site.blurb}. +${site.data} data.`);
      return EVENT_SURVEY;
    }
    return 0;
  }

  function mineAndCollide(dt) {
    let events = 0;
    const speed = Math.hypot(ship.vx, ship.vy);
    for (const rock of asteroids) {
      if (!rock.active) continue;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 8 || rock.x > FIELD.width - 8) rock.vx = -rock.vx;
      if (rock.y < 100 || rock.y > FIELD.height - 8) rock.vy = -rock.vy;
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d > rock.radius + ASTEROIDS.mineRange) continue;
      if (speed < ASTEROIDS.slowMineSpeed && rock.ore > 0) {
        const take = Math.min(ASTEROIDS.mineRate * dt, rock.ore);
        rock.ore -= take;
        state.ore += take;
        state.mined += take;
        events |= EVENT_MINE;
        if (rock.ore <= 0) {
          rock.active = false;
          floater(rock.x, rock.y - 16, 'ASTEROID DEPLETED', '#93a1bd');
          pushLog('Mined an asteroid dry.');
        }
      } else if (d < rock.radius + SHIP.radius && ship.invulnerable === 0) {
        ship.hull -= ASTEROIDS.hitDamage;
        ship.invulnerable = SHIP.invulnerable;
        ship.vx = ((ship.x - rock.x) / Math.max(d, 1)) * 160;
        ship.vy = ((ship.y - rock.y) / Math.max(d, 1)) * 160;
        floater(ship.x, ship.y - 22, `HULL -${ASTEROIDS.hitDamage}`, '#ff6b5e');
        pushLog(`Struck an asteroid — hull ${Math.max(0, Math.round(ship.hull))}.`);
        events |= EVENT_HIT;
      }
    }
    return events;
  }

  function checkStarAndPods(dt) {
    let events = 0;
    const d = distance(ship.x, ship.y, STAR.x, STAR.y);
    if (d < STAR.heatRadius) {
      ship.hull -= STAR.heatDamage * dt;
      if (ship.invulnerable === 0) {
        ship.invulnerable = 0.4;
        pushLog('Warning: too close to the star — hull burning.');
      }
    }
    for (const pod of pods) {
      if (pod.taken) continue;
      if (distance(ship.x, ship.y, pod.x, pod.y) < 34) {
        pod.taken = true;
        ship.fuel = Math.min(100, ship.fuel + pod.fuel);
        floater(pod.x, pod.y - 18, `+${pod.fuel} FUEL`, '#4fc3f7');
        pushLog(`Picked up a fuel pod (+${pod.fuel} fuel).`);
        events |= EVENT_REFUEL;
      }
    }
    return events;
  }

  function tickFloatersAndScan(dt) {
    if (scan.active) {
      scan.age += dt;
      scan.radius = Math.min(SCAN.radius, scan.age * 420);
      if (scan.age > 0.9) scan.active = false;
    }
    for (const item of floaters) {
      if (!item.active) continue;
      item.age += dt;
      item.y -= 18 * dt;
      if (item.age > item.life) item.active = false;
    }
    for (const planet of planets) {
      if (planet.docked > 0) planet.docked = Math.max(0, planet.docked - dt);
    }
    if (state.scanCooldown > 0) state.scanCooldown = Math.max(0, state.scanCooldown - dt);
  }

  /**
   * One fixed step. `control` carries thrust/turn/brake, mouse steering, and the one-shot
   * scan and dock presses. With `demo` set (the title screen's backdrop) the ship drifts,
   * nothing scores and nothing can end the run.
   */
  function step(dt, control, demo) {
    let events = 0;
    state.elapsed += dt;
    if (!demo) state.timeLeft = Math.max(0, state.timeLeft - dt);
    movePlanets(dt);
    const thrusting = flyShip(dt, control);
    state.thrusting = thrusting;
    if (!demo) {
      if (control.scan) events |= fireScan();
      if (control.dock) events |= dock();
      events |= mineAndCollide(dt);
      events |= checkStarAndPods(dt);
      if (ship.fuel <= 0) {
        state.over = true;
        state.reason = 'stranded';
        pushLog('Out of fuel — the ship drifts, stranded.');
        return events | EVENT_OVER;
      }
      if (ship.hull <= 0) {
        state.over = true;
        state.reason = 'destroyed';
        pushLog('Hull breached — the expedition is lost.');
        return events | EVENT_OVER;
      }
      if (state.charted >= GOAL.planets && state.ore >= GOAL.ore && state.data >= GOAL.data) {
        state.over = true;
        state.won = true;
        state.reason = 'complete';
        pushLog('Expedition complete — every planet charted, cargo full.');
        return events | EVENT_WIN;
      }
      if (state.timeLeft <= 0) {
        state.over = true;
        state.reason = 'time';
        pushLog('The window closed — the expedition ends here.');
        return events | EVENT_OVER;
      }
    }
    tickFloatersAndScan(dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
