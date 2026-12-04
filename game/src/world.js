// The game's rules and state, with no drawing and no browser in it:
// the survey ship, the worlds, fuel, scanning, mining, relics, the Hollow
// Star, the asteroid belt and the discovery log. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react
// (sound, announcements) without the world knowing about screens.
import { ASTEROID, BELT, LOG_MAX, SHIP, WORLD, WORLDS } from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_RELIC = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_COMPLETE = 16;
export const EVENT_DOCK = 32;
export const EVENT_DEPLETED = 64;
export const EVENT_RESCUE = 128;

const RESCUE_COST = 25;
const RESCUE_FUEL = 30;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const worlds = WORLDS.map((w) => ({
    ...w,
    scanned: false,
    yieldLeft: w.yieldAmount ?? 0,
    relicTaken: false,
    revealed: !w.hidden,
  }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID.count; i += 1) {
    const a = random() * Math.PI * 2;
    const d = Math.sqrt(random());
    asteroids.push({
      x: BELT.x + Math.cos(a) * d * BELT.rx,
      y: BELT.y + Math.sin(a) * d * BELT.ry,
      vx: range(random, -14, 14),
      vy: range(random, -10, 10),
      r: ASTEROID.minR + random() * (ASTEROID.maxR - ASTEROID.minR),
      rot: random() * Math.PI * 2,
      vr: range(random, -0.4, 0.4),
      seed: random(),
    });
  }

  const ship = { x: 420, y: 790, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0 };
  const state = {
    ship,
    worlds,
    asteroids,
    particles: [],
    log: [],
    ore: 0,
    score: 0,
    relics: 0,
    deepScan: false,
    elapsed: 0,
    charted: 0,
    complete: false,
    over: false,
    overReason: '',
    docked: false,
    mining: false,
    miningWorld: null,
    scanPulse: null,
    targetId: null,
    rescueUsed: 0,
    mineTick: 0,
  };

  function log(text, kind) {
    state.log.unshift({ t: state.elapsed, text, kind: kind || 'info' });
    if (state.log.length > LOG_MAX) state.log.length = LOG_MAX;
  }

  function worldById(id) {
    return state.worlds.find((w) => w.id === id) ?? null;
  }

  function nearestWorld(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const w of state.worlds) {
      if (!w.revealed) continue;
      const d = dist(x, y, w.x, w.y) - w.r;
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best === null ? null : { world: best, gap: bestD };
  }

  function chartedCount() {
    return state.worlds.filter((w) => w.id !== 'haven' && w.scanned).length;
  }

  function surveyTotal() {
    return state.worlds.filter((w) => w.id !== 'haven').length;
  }

  function spawnParticles(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + random() * 0.5,
        maxLife: 1,
        size: 1.5 + random() * 2.5,
        color,
      });
    }
    if (state.particles.length > 400) state.particles.splice(0, state.particles.length - 400);
  }

  function reset() {
    ship.x = 420;
    ship.y = 790;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invuln = 0;
    for (const w of state.worlds) {
      w.scanned = false;
      w.yieldLeft = w.yieldAmount ?? 0;
      w.relicTaken = false;
      w.revealed = !w.hidden;
    }
    state.ore = 0;
    state.score = 0;
    state.relics = 0;
    state.deepScan = false;
    state.elapsed = 0;
    state.charted = 0;
    state.complete = false;
    state.over = false;
    state.overReason = '';
    state.docked = false;
    state.mining = false;
    state.miningWorld = null;
    state.scanPulse = null;
    state.targetId = null;
    state.rescueUsed = 0;
    state.particles.length = 0;
    state.log.length = 0;
    log('KESTREL away from Haven Station. Chart the Veyl Reach: 5 worlds, 3 relics, 1 hollow star.', 'info');
  }

  function scan(world) {
    if (world.scanned) return 0;
    world.scanned = true;
    state.score += world.value;
    state.charted = chartedCount();
    log(world.discovery, 'good');
    state.scanPulse = { x: world.x, y: world.y, r: world.r, t: 0 };
    spawnParticles(world.x, world.y, 26, '#4fd8c7', 120);
    let events = EVENT_SCAN;
    if (world.relic && !world.relicTaken) {
      world.relicTaken = true;
      state.relics += 1;
      state.score += 100;
      events |= EVENT_RELIC;
      if (state.relics >= 3) {
        state.deepScan = true;
        const hollow = worldById('hollow');
        hollow.revealed = true;
        log('DEEP SCAN ready — a seventh signal burns at the far edge: THE HOLLOW STAR.', 'good');
      }
    }
    if (state.charted === surveyTotal()) {
      state.complete = true;
      events |= EVENT_COMPLETE;
      log('SURVEY COMPLETE — every world in the Veyl Reach is charted. KESTREL, come home a legend.', 'good');
    }
    return events;
  }

  /**
   * One fixed step. input: {ax, ay} thrust direction (unit-ish, may be 0),
   * scan: true on the frame the scan key/click fires, rescue: true on the
   * frame the rescue key fires. With `harmless` set (the title screen's
   * backdrop) the ship drifts and nothing scores, breaks or logs.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);
    if (state.scanPulse) {
      state.scanPulse.t += dt;
      if (state.scanPulse.t > 1.1) state.scanPulse = null;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    const thrusting = (input.ax !== 0 || input.ay !== 0) && ship.fuel > 0 && !state.complete && !state.over;
    if (thrusting) {
      const len = Math.hypot(input.ax, input.ay) || 1;
      ship.vx += (input.ax / len) * SHIP.thrust * dt;
      ship.vy += (input.ay / len) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      const tx = ship.x - ship.vx * 0.06;
      const ty = ship.y - ship.vy * 0.06;
      // A ribbon, not dots: two particles a step, slightly offset, long-lived.
      const perpX = -ship.vy / (Math.hypot(ship.vx, ship.vy) || 1);
      const perpY = ship.vx / (Math.hypot(ship.vx, ship.vy) || 1);
      for (const side of [-1, 1]) {
        state.particles.push({
          x: tx + perpX * side * 3, y: ty + perpY * side * 3,
          vx: -ship.vx * 0.15 + range(random, -10, 10),
          vy: -ship.vy * 0.15 + range(random, -10, 10),
          life: 0.55 + random() * 0.2, maxLife: 0.75, size: 2.2 + random() * 1.6, color: '#ffb347',
        });
      }
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);
    // Planets are solid: the ship slides around them, never through them.
    for (const w of state.worlds) {
      if (!w.revealed) continue;
      const d = dist(ship.x, ship.y, w.x, w.y);
      const min = w.r + SHIP.radius;
      if (d < min && d > 0.01) {
        const nx = (ship.x - w.x) / d;
        const ny = (ship.y - w.y) / d;
        ship.x = w.x + nx * min;
        ship.y = w.y + ny * min;
        const inward = ship.vx * nx + ship.vy * ny;
        if (inward < 0) {
          ship.vx -= inward * nx * 1.4;
          ship.vy -= inward * ny * 1.4;
        }
      }
    }

    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vr * dt;
      if (a.x < BELT.x - BELT.rx - 60) a.x = BELT.x + BELT.rx + 40;
      if (a.x > BELT.x + BELT.rx + 60) a.x = BELT.x - BELT.rx - 40;
      if (a.y < BELT.y - BELT.ry - 60) a.y = BELT.y + BELT.ry + 40;
      if (a.y > BELT.y + BELT.ry + 60) a.y = BELT.y - BELT.ry - 40;
    }

    if (harmless || state.complete || state.over) {
      state.docked = false;
      state.mining = false;
      return events;
    }

    // Asteroid collision.
    if (ship.invuln === 0) {
      for (const a of state.asteroids) {
        if (dist(ship.x, ship.y, a.x, a.y) < a.r + SHIP.radius - 2) {
          ship.hull -= ASTEROID.hitDamage;
          ship.invuln = ASTEROID.invuln;
          ship.vx += (ship.x - a.x) * 2.2;
          ship.vy += (ship.y - a.y) * 2.2;
          log(`Hull strike in the Shattered Choir — ${ASTEROID.hitDamage} damage.`, 'bad');
          spawnParticles(ship.x, ship.y, 18, '#ff7a6b', 140);
          events |= EVENT_HIT;
          break;
        }
      }
    }

    // Docking at Haven: refuel + repair.
    const haven = worldById('haven');
    const havenGap = dist(ship.x, ship.y, haven.x, haven.y) - haven.r;
    state.docked = havenGap < SHIP.dockRange * 0.55;
    if (state.docked) {
      if (ship.fuel < SHIP.fuelMax || ship.hull < SHIP.hullMax) {
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 34 * dt);
        ship.hull = Math.min(SHIP.hullMax, ship.hull + 9 * dt);
        events |= EVENT_DOCK;
      }
    }

    // Scanning: the nearest revealed survey world inside scan range.
    // Haven is home, already known — it is never scanned.
    if (input.scan) {
      const near = nearestWorld(ship.x, ship.y);
      if (near && near.world.id !== 'haven' && near.gap < SHIP.scanRange) {
        if (!near.world.scanned) events |= scan(near.world);
        else if (ship.fuel >= SHIP.scanCost) {
          ship.fuel -= SHIP.scanCost;
          state.scanPulse = { x: near.world.x, y: near.world.y, r: near.world.r, t: 0 };
        }
      }
    }

    // Mining: hold inside a scanned world's orbit while it still yields.
    state.mining = false;
    state.miningWorld = null;
    const near = nearestWorld(ship.x, ship.y);
    if (near && near.world.scanned && near.world.yieldLeft > 0 && near.gap < SHIP.scanRange && near.world.id !== 'haven') {
      state.mining = true;
      state.miningWorld = near.world;
      const take = Math.min(near.world.yieldLeft, SHIP.mineRate * dt);
      near.world.yieldLeft -= take;
      if (near.world.yield === 'fuel') ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + take);
      else state.ore += take;
      state.score += take * 0.5;
      state.mineTick += dt;
      if (random() < 0.12) {
        spawnParticles(ship.x + range(random, -10, 10), ship.y + range(random, -10, 10), 1, near.world.yield === 'fuel' ? '#9fe8ff' : '#ffd166', 40);
      }
      if (near.world.yieldLeft <= 0) {
        log(`${near.world.name} — deposit exhausted. The vein runs dry.`, 'warn');
        events |= EVENT_DEPLETED;
      }
    }

    // Rescue tug: stranded with no fuel and enough credits.
    if (input.rescue && ship.fuel < 5 && !state.docked && state.score >= RESCUE_COST) {
      state.score -= RESCUE_COST;
      state.rescueUsed += 1;
      ship.x = haven.x;
      ship.y = haven.y + haven.r + 70;
      ship.vx = 0;
      ship.vy = 0;
      ship.fuel = RESCUE_FUEL;
      log(`Rescue tug towed KESTREL home — ${RESCUE_COST} cr. Fuel 30. Fly smarter, Captain.`, 'warn');
      events |= EVENT_RESCUE;
    }

    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      state.overReason = 'hull';
      log('KESTREL is breaking up. The Reach keeps its secrets — this time.', 'bad');
      spawnParticles(ship.x, ship.y, 40, '#ff7a6b', 200);
      events |= EVENT_OVER;
    }
    return events;
  }

  /** Steer toward a point: returns {ax, ay} thrust plus a scan flag. Used by the autopilot and the click-to-fly. */
  function steerTo(tx, ty, arrive) {
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    const d = Math.hypot(dx, dy);
    const want = arrive ? 0 : 120;
    if (d < 60) {
      // Hold station: brake against velocity.
      return { ax: -ship.vx * 0.02, ay: -ship.vy * 0.02, scan: false };
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    const toward = { x: dx / d, y: dy / d };
    // Brake late so the ship settles near the target instead of orbiting it.
    const brake = d < 260 && speed > 140;
    const ax = brake ? -ship.vx * 0.03 : toward.x;
    const ay = brake ? -ship.vy * 0.03 : toward.y;
    void want;
    return { ax, ay, scan: false };
  }

  /** The autopilot: pick the nearest uncharted world, fly to it, scan, mine it dry, repeat. */
  function autopilot() {
    if (state.complete || state.over) return { ax: 0, ay: 0, scan: false, rescue: false };
    const haven = worldById('haven');
    const havenGap = dist(ship.x, ship.y, haven.x, haven.y) - haven.r;
    // Fuel is the routing decision: when the tanks run low, detour home first.
    // A stranded ship (fuel 0) cannot fly there — the rescue tug fires instead.
    if (ship.fuel < 35 && !state.docked && havenGap > 40) {
      if (ship.fuel < 5 && state.score >= RESCUE_COST) return { ax: 0, ay: 0, scan: false, rescue: true };
      const move = steerTo(haven.x, haven.y + haven.r + 60, true);
      return { ax: move.ax, ay: move.ay, scan: false, rescue: false };
    }
    if (state.docked && ship.fuel < 99) {
      return { ax: -ship.vx * 0.03, ay: -ship.vy * 0.03, scan: false, rescue: false };
    }
    let target = null;
    if (state.targetId) target = worldById(state.targetId);
    if (!target || (target.scanned && target.yieldLeft <= 0)) {
      // A world that is charted AND mined dry is done: move on.
      target = null;
      let bestD = Infinity;
      for (const w of state.worlds) {
        if (!w.revealed || w.scanned || w.id === 'haven') continue;
        const d = dist(ship.x, ship.y, w.x, w.y);
        if (d < bestD) { bestD = d; target = w; }
      }
      if (target) state.targetId = target.id;
    }
    if (!target) return { ax: 0, ay: 0, scan: false, rescue: false };
    const gap = dist(ship.x, ship.y, target.x, target.y) - target.r;
    const move = steerTo(target.x, target.y, true);
    let scan = false;
    if (gap < SHIP.scanRange * 0.9) {
      if (!target.scanned) scan = true;
      else if (target.yieldLeft > 0) {
        // Hold in orbit and mine: brake to a stop inside range.
        return { ax: -ship.vx * 0.03, ay: -ship.vy * 0.03, scan: false, rescue: false };
      }
    }
    // Stranded check: no fuel, far from home, credits to spare.
    const rescue = ship.fuel < 5 && state.score >= RESCUE_COST;
    return { ax: move.ax, ay: move.ay, scan, rescue };
  }

  reset();
  return { state, reset, step, scan, log, worldById, nearestWorld, chartedCount, autopilot, steerTo };
}
