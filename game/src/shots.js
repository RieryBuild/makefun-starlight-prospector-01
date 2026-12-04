// The screenshot scenes behind ?shot=start|cover|scan|complete. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by the autopilot (fly to the nearest uncharted world,
// scan it, mine it dry, repeat), so the frame is what a real survey
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_SCAN } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const COVER_SECONDS = 75;
const SCAN_LIMIT_SECONDS = 240;
const COMPLETE_LIMIT_SECONDS = 900;

function runFor(world, seconds, inputFn) {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events |= world.step(STEP, inputFn(), false);
    if (world.state.complete || world.state.over) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it
 * and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'cover' && name !== 'scan' && name !== 'complete') {
    // Title backdrop: park the ship where the frame is composed — Morvath's
    // rings low-left, Virelia low-right, the belt arcing through.
    world.state.ship.x = 1800;
    world.state.ship.y = 1250;
    world.state.ship.vx = 12;
    world.state.ship.vy = -6;
    runFor(world, START_SECONDS, () => ({ ax: 0, ay: 0, scan: false, rescue: false }));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    // Fly until the first scan lands, then hold the pulse frame.
    let scanned = false;
    for (let i = 0; i < SCAN_LIMIT_SECONDS / STEP && !scanned; i += 1) {
      const events = world.step(STEP, world.autopilot(), false);
      if (events & EVENT_SCAN) scanned = true;
      if (world.state.over) break;
    }
    // Twelve more frames so the scan ring is wide and the log is set.
    for (let i = 0; i < 12; i += 1) world.step(STEP, { ax: 0, ay: 0, scan: false, rescue: false }, false);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'complete') {
    runFor(world, COMPLETE_LIMIT_SECONDS, () => world.autopilot());
    return { screen: world.state.complete ? SCREEN_COMPLETE : SCREEN_PLAY, best: world.state.score };
  }
  // cover: a mid-survey frame — two worlds charted, ore coming in.
  let charted = 0;
  for (let i = 0; i < COVER_SECONDS / STEP; i += 1) {
    world.step(STEP, world.autopilot(), false);
    charted = world.state.charted;
    if ((charted >= 2 && world.state.ore > 8) || world.state.complete || world.state.over) break;
  }
  void charted;
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
