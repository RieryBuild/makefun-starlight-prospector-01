// Keyboard + mouse, one job: turn presses and clicks into the intents the
// world consumes (thrust vector, scan edge, rescue edge, pause, mute).
// Clicking space sets a fly-to target the autopilot steers toward.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_RESCUE = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let scanEdge = false;
  let rescueEdge = false;
  let confirmEdge = false;
  let pauseEdge = false;
  let muteEdge = false;
  let clickTarget = null;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') { confirmEdge = true; event.preventDefault(); }
    if (event.code === 'KeyE') scanEdge = true;
    if (event.code === 'KeyR') rescueEdge = true;
    if (event.code === 'KeyP' || event.code === 'Escape') pauseEdge = true;
    if (event.code === 'KeyM') muteEdge = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    clickTarget = toWorld(x, y);
    confirmEdge = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  function direction() {
    let ax = 0;
    let ay = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ax += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ay -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ay += 1;
    return { ax, ay };
  }

  /** Consume the edge-triggered actions; call once per frame. */
  function takeActions() {
    const out = {
      confirm: confirmEdge,
      pause: pauseEdge,
      scan: scanEdge,
      rescue: rescueEdge,
      mute: muteEdge,
      clickTarget,
    };
    scanEdge = false;
    rescueEdge = false;
    confirmEdge = false;
    pauseEdge = false;
    muteEdge = false;
    clickTarget = null;
    return out;
  }

  return { direction, takeActions };
}
