// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot, so the frame
// is what a real game looks like and the same seed always gives the same frame.

import { HOME, STAR, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 150;
const END_LIMIT_SECONDS = 600;
const SCAN_LIMIT_SECONDS = 120;

/** Where the autopilot is headed, and how it gets there. With `seekHidden` it flies at the
 * nearest unrevealed anomaly instead: the scan scene's driver, which stages a real reveal. */
function pickTarget(state, seekHidden) {
  const ship = state.ship;
  if (seekHidden) {
    let site = null;
    let best = Infinity;
    for (const item of state.anomalies) {
      if (item.revealed) continue;
      const d = Math.hypot(item.x - ship.x, item.y - ship.y);
      if (d < best) { best = d; site = item; }
    }
    if (site !== null) return { x: site.x, y: site.y, dock: false, slow: 90, range: 260 };
  }
  if (ship.fuel < 28) return { x: HOME.x, y: HOME.y, dock: true, slow: 90 };
  for (const planet of state.planets) {
    if (!planet.charted) return { x: planet.x, y: planet.y, dock: true, slow: 95, range: planet.radius + 46 };
  }
  // Ore is the binding goal, but a revealed anomaly on the way pays data: take whichever
  // is nearer, rocks while ore is short, sites while they are still unsurveyed.
  const candidates = [];
  if (state.ore < 120) {
    for (const item of state.asteroids) {
      if (!item.active || item.ore <= 0) continue;
      candidates.push({ x: item.x, y: item.y, dock: false, slow: 45, range: 28, d: Math.hypot(item.x - ship.x, item.y - ship.y) });
    }
  }
  for (const site of state.anomalies) {
    if (!site.revealed || site.surveyed) continue;
    candidates.push({ x: site.x, y: site.y, dock: true, slow: 80, range: 70, d: Math.hypot(site.x - ship.x, site.y - ship.y) });
  }
  if (candidates.length > 0) {
    candidates.sort((a, b) => a.d - b.d);
    return candidates[0];
  }
  return { x: HOME.x, y: HOME.y, dock: true, slow: 90 };
}

/** The autopilot: what the screenshot scenes steer with. Exported for headless tests. */
export function autopilot(state, seekHidden) {
  const ship = state.ship;
  const target = pickTarget(state, seekHidden);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Detour around the star: if the straight line to the target crosses the star's heat
  // zone, aim at a waypoint 150 px from the star, on the side closer to the target.
  let aimX = target.x;
  let aimY = target.y;
  if (dist > 70) {
    const t = Math.max(0, Math.min(1, ((STAR.x - ship.x) * dx + (STAR.y - ship.y) * dy) / (dist * dist)));
    const cx = ship.x + dx * t;
    const cy = ship.y + dy * t;
    if (Math.hypot(STAR.x - cx, STAR.y - cy) < 130) {
      const ax = STAR.x - ship.x;
      const ay = STAR.y - ship.y;
      const ad = Math.hypot(ax, ay) || 1;
      const px = -ay / ad;
      const py = ax / ad;
      const side = Math.sign(px * dx + py * dy) || 1;
      aimX = STAR.x + px * side * 150;
      aimY = STAR.y + py * side * 150;
    }
  }
  const want = Math.atan2(aimY - ship.y, aimX - ship.x);
  let diff = (want - ship.angle) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const speed = Math.hypot(ship.vx, ship.vy);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  // Slow down for rocks dead ahead: a slow touch mines them, a fast one costs hull.
  let nearRock = false;
  for (const rock of state.asteroids) {
    if (!rock.active) continue;
    const rx = rock.x - ship.x;
    const ry = rock.y - ship.y;
    const ahead = rx * Math.cos(ship.angle) + ry * Math.sin(ship.angle);
    const side = Math.abs(-rx * Math.sin(ship.angle) + ry * Math.cos(ship.angle));
    if (ahead > 0 && ahead < 110 && side < rock.radius + 26) { nearRock = true; break; }
  }
  const brake = (speed > target.slow && dist < 190) || (nearRock && speed > 80) ? 1 : 0;
  // Coast when already moving fast enough: thrust is for getting going, not for staying going.
  const wantSpeed = dist > 350 ? 145 : 110;
  const thrust = Math.abs(diff) < 0.5 && dist > 34 && brake === 0 && speed < wantSpeed ? 1 : 0;
  const scan = state.scanCooldown <= 0 && state.anomalies.some((site) => !site.revealed) ? true : false;
  const dock = target.dock && dist < (target.range ?? 70);
  return { turn, thrust, brake, steer: null, scan, dock };
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { turn: 0, thrust: 0, brake: 0, steer: null, scan: false, dock: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    for (let index = 0; index < SCAN_LIMIT_SECONDS / STEP; index += 1) {
      const before = state.anomalies.filter((site) => site.revealed).length;
      world.step(STEP, autopilot(state, true), false);
      const after = state.anomalies.filter((site) => site.revealed).length;
      if (after > before) {
        // Let the pulse grow to a visible ring before freezing the frame.
        for (let j = 0; j < 15; j += 1) world.step(STEP, { turn: 0, thrust: 0, brake: 0, steer: null, scan: false, dock: false }, false);
        return { screen: SCREEN_PLAY, best: 0 };
      }
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(state), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
    // The play scene freezes mid-expedition: a few planets charted, cargo half full.
    if (name === 'play' && state.elapsed >= 38) break;
  }
  const over = state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? scoreOf(state) : 0 };
}

/** The same score the game over screen shows, without the win time bonus. */
export function scoreOf(state) {
  return Math.floor(state.ore) * 10 + Math.floor(state.data) * 15 + state.charted * 250 + state.surveyed * 150;
}
