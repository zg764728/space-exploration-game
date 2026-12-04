// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// survey map is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Nebulae and stars are painted once at boot onto an offscreen canvas, so a frame
// costs one image draw plus the ships, planets and panels. Canvas text for the HUD, the
// discovery log and the panels.

import { FIELD, FONT, GOAL, HOME, PALETTE, STAR } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOG = { x: 972, y: 66, width: 292, row: 24, title: 30 };
const HUD = { height: 58 };
const PANEL = { width: 640, line: 30 };

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createRenderer(canvas, seed) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, cssScale: 1, cssX: 0, cssY: 0 };
  const random = createRandom(seed ^ 0x9e3779b9);
  const trail = [];
  const fonts = new Map();

  // --- backdrop: three nebula clouds and three layers of stars, painted once ---
  const backdrop = document.createElement('canvas');
  backdrop.width = FIELD.width;
  backdrop.height = FIELD.height;
  {
    const bg = backdrop.getContext('2d');
    const sky = bg.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    bg.fillStyle = sky;
    bg.fillRect(0, 0, FIELD.width, FIELD.height);
    const clouds = [
      { x: 950, y: 130, r: 300, color: 'rgba(88, 60, 160, 0.20)' },
      { x: 180, y: 120, r: 260, color: 'rgba(20, 90, 140, 0.18)' },
      { x: 1080, y: 560, r: 280, color: 'rgba(160, 60, 90, 0.14)' },
      { x: 620, y: 640, r: 240, color: 'rgba(30, 120, 90, 0.12)' },
    ];
    for (const cloud of clouds) {
      const glow = bg.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
      glow.addColorStop(0, cloud.color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      bg.fillStyle = glow;
      bg.fillRect(cloud.x - cloud.r, cloud.y - cloud.r, cloud.r * 2, cloud.r * 2);
    }
    for (let layer = 0; layer < 3; layer += 1) {
      const count = [150, 90, 40][layer];
      for (let i = 0; i < count; i += 1) {
        const x = random() * FIELD.width;
        const y = random() * FIELD.height;
        const size = [1, 1.5, 2.4][layer];
        const bright = 0.35 + random() * 0.6;
        bg.fillStyle = `rgba(255, 255, 255, ${bright})`;
        bg.fillRect(x, y, size, size);
      }
    }
  }

  // Surface marks per planet, fixed at boot from the same seed.
  const marks = new Map();
  function planetMarks(name, count) {
    if (!marks.has(name)) {
      const list = [];
      const prand = createRandom(seed + name.length * 7919 + name.charCodeAt(0) * 131);
      for (let i = 0; i < count; i += 1) {
        list.push({ a: prand() * Math.PI * 2, d: prand() * 0.62, r: 1.5 + prand() * 3.5, shade: prand() });
      }
      marks.set(name, list);
    }
    return marks.get(name);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    const rect = canvas.getBoundingClientRect();
    view.cssScale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    view.cssX = (rect.width - FIELD.width * view.cssScale) / 2;
    view.cssY = (rect.height - FIELD.height * view.cssScale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color, edge) {
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x + 1, y + 1, (width - 2) * clamp(fraction, 0, 1), height - 2);
    context.strokeStyle = edge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  }

  function drawStar(state) {
    const pulse = 1 + Math.sin(state.elapsed * 1.4) * 0.04;
    const glow = context.createRadialGradient(STAR.x, STAR.y, STAR.radius * 0.4, STAR.x, STAR.y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 120, 40, 0.16)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    context.fillStyle = glow;
    context.fillRect(STAR.x - STAR.radius * 3.2, STAR.y - STAR.radius * 3.2, STAR.radius * 6.4, STAR.radius * 6.4);
    const body = context.createRadialGradient(STAR.x - 10, STAR.y - 12, 4, STAR.x, STAR.y, STAR.radius * pulse);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.55, '#ffb347');
    body.addColorStop(1, '#e85d1f');
    context.fillStyle = body;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius * pulse, 0, Math.PI * 2);
    context.fill();
    text('SOL', STAR.x, STAR.y + STAR.radius + 20, 13, PALETTE.muted, 'center');
  }

  function drawOrbits(state) {
    context.strokeStyle = 'rgba(147, 161, 189, 0.20)';
    context.lineWidth = 1;
    context.setLineDash([3, 7]);
    for (const planet of state.planets) {
      context.beginPath();
      context.ellipse(STAR.x, STAR.y, planet.orbit, planet.orbit * 0.82, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.setLineDash([]);
  }

  function drawPlanet(planet) {
    // Light falls from the star: the lit side faces it, the far side sinks into shadow.
    const dx = STAR.x - planet.x;
    const dy = STAR.y - planet.y;
    const dist = Math.hypot(dx, dy) || 1;
    const lx = planet.x + (dx / dist) * planet.radius * 0.35;
    const ly = planet.y + (dy / dist) * planet.radius * 0.35;
    const sphere = context.createRadialGradient(lx, ly, planet.radius * 0.1, planet.x, planet.y, planet.radius);
    sphere.addColorStop(0, planet.glow);
    sphere.addColorStop(0.55, planet.body);
    sphere.addColorStop(1, planet.deep);
    context.fillStyle = sphere;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    // Surface marks: craters and bands, darker where the light does not reach.
    for (const mark of planetMarks(planet.name, 7)) {
      const mx = planet.x + Math.cos(mark.a) * mark.d * planet.radius;
      const my = planet.y + Math.sin(mark.a) * mark.d * planet.radius;
      context.fillStyle = mark.shade > 0.5 ? 'rgba(0, 0, 0, 0.22)' : 'rgba(255, 255, 255, 0.16)';
      context.beginPath();
      context.arc(mx, my, mark.r, 0, Math.PI * 2);
      context.fill();
    }
    if (planet.name === 'Halo') {
      context.strokeStyle = 'rgba(220, 200, 255, 0.65)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(planet.x, planet.y, planet.radius * 1.7, planet.radius * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    // Night side: a soft dark crescent opposite the star.
    const shade = context.createRadialGradient(
      planet.x - (dx / dist) * planet.radius * 0.5, planet.y - (dy / dist) * planet.radius * 0.5, planet.radius * 0.3,
      planet.x, planet.y, planet.radius * 1.05,
    );
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = shade;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    // Label: name, kind, and whether it is charted yet — below the planet when the HUD
    // and the objective line would cover it.
    const labelAbove = planet.y - planet.radius - 36 > 78;
    const nameY = labelAbove ? planet.y - planet.radius - 22 : planet.y + planet.radius + 20;
    const statusY = labelAbove ? planet.y - planet.radius - 6 : planet.y + planet.radius + 36;
    text(planet.name, planet.x, nameY, 15, PALETTE.bright, 'center', '600');
    if (planet.charted) text('CHARTED ✓', planet.x, statusY, 11, '#7ee081', 'center');
    else text('UNCHARTED', planet.x, statusY, 11, PALETTE.gold, 'center');
  }

  function drawHome(state) {
    const bob = Math.sin(state.elapsed * 1.2) * 2;
    context.strokeStyle = '#7cc4ff';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(HOME.x, HOME.y + bob, HOME.radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#12264a';
    context.beginPath();
    context.arc(HOME.x, HOME.y + bob, HOME.radius - 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7cc4ff';
    context.fillRect(HOME.x - 12, HOME.y + bob - 3, 24, 6);
    context.fillRect(HOME.x - 3, HOME.y + bob - 12, 6, 24);
    text('HOME STATION', HOME.x, HOME.y + bob + HOME.radius + 18, 12, '#7cc4ff', 'center', '600');
    text('refuel + repair', HOME.x, HOME.y + bob + HOME.radius + 34, 11, PALETTE.muted, 'center');
  }

  function drawPods(state) {
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const bob = Math.sin(state.elapsed * 2 + pod.x) * 2;
      context.strokeStyle = PALETTE.fuel;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(pod.x, pod.y + bob, 11, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.fuel;
      context.beginPath();
      context.arc(pod.x, pod.y + bob, 4, 0, Math.PI * 2);
      context.fill();
      text('FUEL', pod.x, pod.y + bob + 26, 11, PALETTE.fuel, 'center', '600');
    }
  }

  function drawAnomalies(state) {
    for (const site of state.anomalies) {
      if (!site.revealed) continue;
      const pulse = 0.5 + Math.sin(state.elapsed * 2.4 + site.x) * 0.2;
      context.save();
      context.translate(site.x, site.y);
      if (site.kind === 'monolith') {
        context.fillStyle = site.surveyed ? '#3a4152' : '#0c0e16';
        context.strokeStyle = `rgba(124, 196, 255, ${pulse})`;
        context.lineWidth = 2;
        context.fillRect(-7, -22, 14, 44);
        context.strokeRect(-7, -22, 14, 44);
      } else if (site.kind === 'comet') {
        context.strokeStyle = `rgba(180, 230, 255, ${0.4 + pulse})`;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(-34, 16);
        context.lineTo(0, 0);
        context.stroke();
        context.fillStyle = '#dff2ff';
        context.beginPath();
        context.arc(0, 0, 8, 0, Math.PI * 2);
        context.fill();
      } else if (site.kind === 'well') {
        context.strokeStyle = `rgba(183, 140, 255, ${pulse})`;
        context.lineWidth = 2;
        for (let ring = 1; ring <= 3; ring += 1) {
          context.beginPath();
          context.ellipse(0, 0, ring * 9, ring * 4, 0.4, 0, Math.PI * 2);
          context.stroke();
        }
        context.fillStyle = '#0a0616';
        context.beginPath();
        context.arc(0, 0, 5, 0, Math.PI * 2);
        context.fill();
      } else {
        // derelict, beacon, wreck: a broken ring station with a blinking light.
        context.strokeStyle = site.surveyed ? '#5d6b87' : '#ffb347';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, 0, 13, 0.4, Math.PI * 1.5);
        context.stroke();
        context.beginPath();
        context.arc(0, 0, 6, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = `rgba(255, 80, 80, ${0.4 + pulse})`;
        context.beginPath();
        context.arc(9, -9, 2.5, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      text(site.name, site.x, site.y + 34, 12, site.surveyed ? '#7ee081' : PALETTE.gold, 'center', '600');
      if (!site.surveyed) text('survey: fly close, press E', site.x, site.y + 50, 11, PALETTE.muted, 'center');
    }
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      if (!rock.active) continue;
      context.fillStyle = rock.ore > 0 ? '#8a7a63' : '#4a4238';
      context.strokeStyle = '#b8a88e';
      context.lineWidth = 1;
      context.beginPath();
      for (let v = 0; v < rock.verts.length; v += 1) {
        const a = rock.angle + (v / rock.verts.length) * Math.PI * 2;
        const r = rock.radius * rock.verts[v];
        const px = rock.x + Math.cos(a) * r;
        const py = rock.y + Math.sin(a) * r;
        if (v === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.stroke();
      if (rock.ore > 0) {
        context.fillStyle = '#ffe9a8';
        context.beginPath();
        context.arc(rock.x, rock.y, 2.2, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawScan(state) {
    if (!state.scan.active) return;
    const frac = state.scan.age / 0.9;
    context.strokeStyle = `rgba(124, 196, 255, ${0.85 * (1 - frac)})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(state.scan.x, state.scan.y, state.scan.radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = `rgba(124, 196, 255, ${0.4 * (1 - frac)})`;
    context.lineWidth = 1;
    context.beginPath();
    context.arc(state.scan.x, state.scan.y, state.scan.radius * 0.6, 0, Math.PI * 2);
    context.stroke();
  }

  function drawShip(state) {
    const ship = state.ship;
    trail.push({ x: ship.x, y: ship.y, age: 0 });
    if (trail.length > 16) trail.shift();
    for (const point of trail) point.age += 1 / 60;
    context.save();
    context.translate(ship.x, ship.y);
    // Engine trail: a fading ribbon behind the ship.
    for (let i = 0; i < trail.length; i += 1) {
      const point = trail[i];
      const alpha = (i / trail.length) * 0.22 * (1 - point.age / 0.4);
      if (alpha <= 0) continue;
      context.fillStyle = `rgba(79, 195, 247, ${alpha})`;
      context.beginPath();
      context.arc(point.x - ship.x, point.y - ship.y, 3 * (i / trail.length) + 1, 0, Math.PI * 2);
      context.fill();
    }
    context.rotate(ship.angle);
    if (state.thrusting) {
      const flicker = 14 + Math.sin(state.elapsed * 42) * 5 + Math.sin(state.elapsed * 71) * 3;
      const flame = context.createLinearGradient(-15, 0, -15 - flicker - 8, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
      flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-15, 6);
      context.lineTo(-15 - flicker - 8, 0);
      context.lineTo(-15, -6);
      context.closePath();
      context.fill();
    }
    // The ship: a dart silhouette with a gold trim, readable at a glance.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(25, 0);
    context.lineTo(-16, 14);
    context.lineTo(-8, 0);
    context.lineTo(-16, -14);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.shipTrim;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = '#12264a';
    context.beginPath();
    context.arc(8, 0, 4.2, 0, Math.PI * 2);
    context.fill();
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) {
      context.strokeStyle = 'rgba(126, 224, 129, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, 22, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  function drawFloaters(state) {
    for (const item of state.floaters) {
      if (!item.active) continue;
      const alpha = 1 - item.age / item.life;
      context.globalAlpha = alpha;
      // Never rise above the objective line: a floater over the HUD text reads as a bug.
      const y = Math.max(item.y, 100);
      const x = clamp(item.x, 120, 1160);
      text(item.text, x, y, 15, item.color, 'center', '700');
      context.globalAlpha = 1;
    }
  }

  function drawHud(state, score) {
    const ship = state.ship;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, HUD.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD.height - 1, FIELD.width, 1);
    // Fuel and hull, left.
    text('FUEL', 18, 22, 13, PALETTE.muted, 'left', '600');
    bar(66, 12, 150, 14, ship.fuel / 100, ship.fuel < 25 ? PALETTE.danger : PALETTE.fuel, '#2a3a5e');
    text(`${Math.ceil(ship.fuel)}`, 222, 24, 14, PALETTE.text, 'left', '600');
    text('HULL', 18, 46, 13, PALETTE.muted, 'left', '600');
    bar(66, 36, 150, 14, ship.hull / 100, ship.hull < 30 ? PALETTE.danger : PALETTE.hull, '#2a3a5e');
    text(`${Math.ceil(ship.hull)}`, 222, 48, 14, PALETTE.text, 'left', '600');
    // Cargo, centre: ore, data, and the six planet dots.
    context.fillStyle = '#ffe9a8';
    context.beginPath();
    context.moveTo(338, 16);
    context.lineTo(346, 24);
    context.lineTo(338, 32);
    context.lineTo(330, 24);
    context.closePath();
    context.fill();
    text(`ORE ${Math.floor(state.ore)} / ${GOAL.ore}`, 354, 24, 16, '#ffe9a8', 'left', '700');
    context.fillStyle = '#7cc4ff';
    context.fillRect(540, 15, 13, 13);
    text(`DATA ${Math.floor(state.data)} / ${GOAL.data}`, 560, 24, 16, '#7cc4ff', 'left', '700');
    text('PLANETS', 330, 48, 12, PALETTE.muted, 'left', '600');
    for (let i = 0; i < GOAL.planets; i += 1) {
      context.fillStyle = i < state.charted ? '#7ee081' : 'rgba(255, 255, 255, 0.18)';
      context.beginPath();
      context.arc(402 + i * 22, 43, 6, 0, Math.PI * 2);
      context.fill();
    }
    // Score and the mission clock, right.
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = Math.floor(state.timeLeft % 60);
    const clock = `${minutes}:${String(seconds).padStart(2, '0')}`;
    text(`SCORE ${score}`, 880, 24, 16, PALETTE.text, 'left', '700');
    text(`TIME ${clock}`, 880, 48, 16, state.timeLeft < 60 ? PALETTE.danger : PALETTE.text, 'left', '700');
    // Objective line under the bar.
    context.textBaseline = 'alphabetic';
    text(
      `EXPEDITION — chart 6 planets · 120 ore · 60 data · mine asteroids slowly · scan to reveal hidden sites`,
      18, HUD.height + 18, 13, PALETTE.muted, 'left',
    );
  }

  function drawLog(state) {
    const entries = state.log;
    const height = LOG.title + entries.length * LOG.row + 10;
    context.fillStyle = PALETTE.panel;
    context.fillRect(LOG.x, LOG.y, LOG.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(LOG.x + 0.5, LOG.y + 0.5, LOG.width - 1, height - 1);
    text('DISCOVERY LOG', LOG.x + 14, LOG.y + 22, 13, PALETTE.gold, 'left', '700');
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const y = LOG.y + LOG.title + i * LOG.row + 16;
      const newest = i === entries.length - 1;
      const shown = entry.text.length > 36 ? entry.text.slice(0, 35) + '…' : entry.text;
      text(entry.time, LOG.x + 14, y, 12, PALETTE.dim, 'left');
      text(shown, LOG.x + 66, y, 12, newest ? PALETTE.logNew : PALETTE.muted, 'left');
    }
  }

  function drawHints(state) {
    if (state.scanCooldown > 0) {
      text(`SCAN … ${state.scanCooldown.toFixed(1)}s`, 300, FIELD.height - 18, 13, PALETTE.dim, 'left');
    } else {
      text('SPACE / right-click — scan pulse', 300, FIELD.height - 18, 13, PALETTE.muted, 'left');
    }
    text('WASD / arrows — thrust · hold mouse — steer · E / click — dock & survey · P — pause', 300, FIELD.height - 40, 13, PALETTE.dim, 'left');
    if (state.ship.fuel < 25) {
      const blink = Math.floor(state.elapsed * 4) % 2 === 0;
      if (blink) text('LOW FUEL! Return to Home Station or find a fuel pod', FIELD.width / 2, 96, 16, PALETTE.danger, 'center', '700');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 120 + lines.length * PANEL.line + 64;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = '#0a1020';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.bright, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * PANEL.line, 17, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 18, PALETTE.gold, 'center', '600');
  }

  function drawTitle(state, best) {
    const lines = [
      'A deep-space survey expedition. Six planets, six hidden sites,',
      'one ship and six minutes of fuel and time to make it count.',
      'Chart every planet. Bring home 120 ore and 60 data.',
      '',
      'WASD / arrows — thrust · hold mouse — steer toward cursor',
      'SPACE — scan pulse · E or click — dock, mine, survey · P — pause',
      '',
      `Best score: ${best}`,
    ];
    drawPanel('STARFALL PROSPECTOR', lines, 'Press ENTER or click to launch', PALETTE.fuel);
  }

  function drawOver(state, best, score) {
    const titles = {
      complete: 'EXPEDITION COMPLETE',
      stranded: 'STRANDED',
      destroyed: 'HULL BREACHED',
      time: 'WINDOW CLOSED',
    };
    const subs = {
      complete: 'Every planet charted. The cargo holds are full. The survey is a triumph.',
      stranded: 'The tanks ran dry far from home. The ship drifts among the stars.',
      destroyed: 'The hull gave out. The expedition ends in silence.',
      time: 'Six minutes gone. The survey window closed with work undone.',
    };
    const lines = [
      subs[state.reason] || '',
      '',
      `Planets charted ${state.charted} / ${GOAL.planets} · Anomalies surveyed ${state.surveyed} / 6`,
      `Ore ${Math.floor(state.ore)} · Data ${Math.floor(state.data)} · Asteroids mined ${Math.floor(state.mined)}`,
      `Score ${score} · Best ${Math.max(best, score)}`,
    ];
    const accent = state.won ? '#7ee081' : PALETTE.danger;
    drawPanel(titles[state.reason] || 'MISSION OVER', lines, 'Press ENTER or click to fly again', accent);
  }

  /** Paint one frame: the map, then the HUD and log, then a panel for the screen. */
  function draw(state, screen, best, score) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(backdrop, 0, 0);
    drawOrbits(state);
    drawStar(state);
    drawHome(state);
    drawPods(state);
    drawAnomalies(state);
    drawAsteroids(state);
    for (const planet of state.planets) drawPlanet(planet);
    drawScan(state);
    drawShip(state);
    drawFloaters(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, score);
    drawLog(state);
    drawHints(state);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', ['The survey waits for you.'], 'Press P or ENTER to resume');
    else if (screen === SCREEN_OVER) drawOver(state, best, score);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Client pixels (e.g. from a pointer event) into field pixels. */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left - view.cssX) / view.cssScale;
      const y = (clientY - rect.top - view.cssY) / view.cssScale;
      return { x, y };
    },
  };
}
