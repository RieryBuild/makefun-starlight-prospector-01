// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, paused, game over and survey complete.
//
// ?seed=N fixes the system. ?shot=start|cover|scan|complete (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_HIT, EVENT_OVER, EVENT_RELIC, EVENT_RESCUE, EVENT_SCAN } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeNebula, makePlanetTexture, makeStarfield } from './textures.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { WORLD } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);

// Art is painted once, from the same seed as the world.
const art = {
  nebula: makeNebula(1400, 900, createRandom(seed + 11)),
  stars: makeStarfield(WORLD.width, WORLD.height, createRandom(seed + 23), 700),
  planets: {},
};
for (const w of world.state.worlds) {
  const tex = makePlanetTexture(w, createRandom(seed + w.x + w.y));
  if (tex) art.planets[w.id] = tex;
}
const renderer = createRenderer(canvas, art);
const audio = createAudio();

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
    world.state.nearest = world.nearestWorld(world.state.ship.x, world.state.ship.y);
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000, false, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => {
    // Screen (view) coords -> world coords through the camera.
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    const vx = (x - ox) / scale;
    const vy = (y - oy) / scale;
    // The camera is centred on the ship; recover it from the renderer via the ship.
    const camX = Math.max(0, Math.min(WORLD.width - 1280, world.state.ship.x - 640));
    const camY = Math.max(0, Math.min(WORLD.height - 720, world.state.ship.y - 360));
    return { x: vx + camX, y: vy + camY };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let clickTarget = null;
  let thrusting = false;
  let mineSoundAt = 0;
  let dockSoundAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    clickTarget = null;
    screen = SCREEN_PLAY;
    announce('Playing. Chart the Veyl Reach: 5 worlds, 3 relics, 1 hollow star.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Survey over. ${Math.floor(world.state.score)} credits. Best ${Math.floor(best)}.`);
  }

  function completeGame() {
    screen = SCREEN_COMPLETE;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Survey complete. ${Math.floor(world.state.score)} credits. Best ${Math.floor(best)}.`);
  }

  function handleActions(actions) {
    if (actions.mute) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      startGame();
      return;
    }
    if (actions.pause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrustStop();
      announce('Paused.');
    } else if (actions.pause && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions.clickTarget && screen === SCREEN_PLAY) clickTarget = actions.clickTarget;
  }

  function step() {
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { ax: 0, ay: 0, scan: false, rescue: false }, true);
      return;
    }
    const dir = input.direction();
    let ax = dir.ax;
    let ay = dir.ay;
    if (ax === 0 && ay === 0 && clickTarget) {
      // Click-to-fly: steer toward the clicked point until close, then clear it.
      const dx = clickTarget.x - world.state.ship.x;
      const dy = clickTarget.y - world.state.ship.y;
      if (Math.hypot(dx, dy) < 50) clickTarget = null;
      else {
        const steer = world.steerTo(clickTarget.x, clickTarget.y, true);
        ax = steer.ax;
        ay = steer.ay;
      }
    }
    thrusting = (ax !== 0 || ay !== 0) && world.state.ship.fuel > 0;
    if (thrusting) audio.thrustStart();
    else audio.thrustStop();
    const events = world.step(STEP, { ax, ay, scan: actions.scan, rescue: actions.rescue }, false);
    if (events & EVENT_SCAN) audio.scanPing();
    if (events & EVENT_RELIC) audio.relic();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_RESCUE) audio.scanPing();
    if (events & EVENT_COMPLETE) {
      audio.complete();
      completeGame();
    } else if (events & EVENT_OVER) {
      audio.over();
      endGame();
    }
    if (world.state.mining && performance.now() - mineSoundAt > 450) {
      mineSoundAt = performance.now();
      audio.mineTick();
    }
    if (world.state.docked && performance.now() - dockSoundAt > 900) {
      dockSoundAt = performance.now();
      audio.dock();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      const actions = input.takeActions();
      handleActions(actions);
    }
    world.state.nearest = world.nearestWorld(world.state.ship.x, world.state.ship.y);
    renderer.draw(world.state, screen, best, now / 1000, thrusting, clickTarget);
  }

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrustStop();
      announce('Paused.');
    }
  });

  announce('Starlight Prospector. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
