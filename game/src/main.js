// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the survey map. ?shot=start|play|scan|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, GOAL, HOME, SCORE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_DOCK, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { scoreOf, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, seed);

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

/** The live score: cargo and discoveries, plus the time left on a win. */
function score(state) {
  const base = scoreOf(state);
  return state.won ? base + Math.floor(state.timeLeft) * SCORE.timeLeft : base;
}

/** Is the click on a dockable object the ship is already alongside? */
function dockTargetAt(state, at) {
  const ship = state.ship;
  if (Math.hypot(at.x - HOME.x, at.y - HOME.y) < 60 && Math.hypot(ship.x - HOME.x, ship.y - HOME.y) < HOME.radius + 44) return true;
  for (const planet of state.planets) {
    if (Math.hypot(at.x - planet.x, at.y - planet.y) < planet.radius + 30
      && Math.hypot(ship.x - planet.x, ship.y - planet.y) < planet.radius + 46) return true;
  }
  for (const site of state.anomalies) {
    if (site.revealed && !site.surveyed
      && Math.hypot(at.x - site.x, at.y - site.y) < 50
      && Math.hypot(ship.x - site.x, ship.y - site.y) < 70) return true;
  }
  return false;
}

function runShot(name) {
  const scene = stageShot(name, world);
  const state = world.state;
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best, score(state));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toField);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Chart ${GOAL.planets} planets, bring home ${GOAL.ore} ore and ${GOAL.data} data.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const final = score(world.state);
    if (final > best) {
      best = final;
      saveBest(best);
    }
    announce(world.state.won
      ? `Expedition complete. Score ${final}. Best ${best}.`
      : `Mission over. Score ${final}. Best ${best}.`);
  }

  // One-shot presses are read once per frame and spent on the first step of that frame,
  // so a scan or a dock between two frames is never lost and never counted twice.
  function handleActions(actions, click) {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if ((actions & ACTION_CONFIRM) || click !== null) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  }

  function step(actions, click, first) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, thrust: 0, brake: 0, steer: null, scan: false, dock: false }, true);
      return;
    }
    const steer = input.steer();
    const control = {
      turn: input.turn(),
      thrust: input.thrusting() ? 1 : 0,
      brake: input.braking() ? 1 : 0,
      steer: steer === null ? null : { active: true, x: steer.x, y: steer.y },
      scan: first && Boolean(actions & ACTION_SCAN),
      dock: first && (Boolean(actions & ACTION_DOCK) || (click !== null && dockTargetAt(world.state, click))),
    };
    const events = world.step(STEP, control, false);
    if (events & EVENT_WIN) endGame();
    else if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`Hit. Hull ${Math.max(0, Math.ceil(world.state.ship.hull))}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const click = input.takeClick();
    handleActions(actions, click);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions, click, first);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, score(world.state));
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Prospector. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
