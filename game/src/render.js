// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 view is scaled to fit the window and centred; the camera
// follows the ship across the 2800x1800 Reach. The HUD is screen space:
// resources top-right, discovery log right, system map bottom-left.
import { BELT, FONT, FONT_MONO, LOG_MAX, MINIMAP, PALETTE, SHIP, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas, art) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const cam = { x: 0, y: 0 };
  const fonts = new Map();

  function font(size, mono) {
    const key = `${size}:${mono ? 'm' : 's'}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${mono ? FONT_MONO : FONT}`);
    return fonts.get(key);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, mono) {
    context.font = font(size, mono);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function cameraFor(state) {
    const s = state.ship;
    cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2));
    cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2));
  }

  // ---- world space ----

  function drawBackdrop() {
    // Nebula + starfield are world-sized; the camera transform already applies.
    context.drawImage(art.nebula, 0, 0, WORLD.width, WORLD.height);
    context.drawImage(art.stars, 0, 0, WORLD.width, WORLD.height);
    // The Shattered Choir: a faint drift of rock and dust.
    context.save();
    context.translate(BELT.x, BELT.y);
    context.strokeStyle = 'rgba(157, 180, 216, 0.18)';
    context.lineWidth = 1.5;
    context.setLineDash([8, 10]);
    context.beginPath();
    context.ellipse(0, 0, BELT.rx, BELT.ry, 0, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.restore();
    context.font = font(13);
    context.fillStyle = 'rgba(157, 180, 216, 0.55)';
    context.textAlign = 'center';
    context.fillText('— THE SHATTERED CHOIR · ASTEROID BELT —', BELT.x, BELT.y - BELT.ry - 14);
  }

  function drawAsteroid(a) {
    context.save();
    context.translate(a.x, a.y);
    context.rotate(a.rot);
    context.beginPath();
    const n = 9;
    for (let i = 0; i < n; i += 1) {
      const ang = (i / n) * Math.PI * 2;
      const rr = a.r * (0.78 + 0.22 * Math.abs(Math.sin(a.seed * 91 + i * 2.7)));
      if (i === 0) context.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else context.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    context.closePath();
    const g = context.createRadialGradient(-a.r * 0.3, -a.r * 0.3, a.r * 0.1, 0, 0, a.r * 1.1);
    g.addColorStop(0, '#8a7a68');
    g.addColorStop(1, '#4a3f34');
    context.fillStyle = g;
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.35)';
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function drawPlanet(w, now) {
    const tex = art.planets[w.id];
    if (tex) {
      context.drawImage(tex.canvas, w.x - tex.size / 2, w.y - tex.size / 2, tex.size, tex.size);
    }
    // Terminator: the night side falls away to the lower right.
    context.save();
    context.beginPath();
    context.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    context.clip();
    const night = context.createRadialGradient(w.x + w.r * 0.7, w.y + w.r * 0.7, w.r * 0.2, w.x + w.r * 0.5, w.y + w.r * 0.5, w.r * 1.5);
    night.addColorStop(0, 'rgba(2,4,13,0.5)');
    night.addColorStop(1, 'rgba(2,4,13,0)');
    context.fillStyle = night;
    context.fillRect(w.x - w.r, w.y - w.r, w.r * 2, w.r * 2);
    context.restore();
    // Rings for the gas giant, drawn over the disc.
    if (w.kind === 'gas') {
      context.save();
      context.translate(w.x, w.y);
      context.rotate(-0.32);
      context.strokeStyle = 'rgba(232, 200, 143, 0.75)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(0, 0, w.r * 1.65, w.r * 0.42, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(180, 140, 90, 0.5)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(0, 0, w.r * 1.85, w.r * 0.5, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    // Labels + status — skipped when they would land on the minimap or the top/bottom HUD bars.
    const labelScreenY = w.y - cam.y - w.r - 16;
    const labelScreenX = w.x - cam.x;
    const overMinimap = labelScreenX > MINIMAP.x - 90 && labelScreenX < MINIMAP.x + MINIMAP.w + 90
      && labelScreenY > MINIMAP.y - 40 && labelScreenY < MINIMAP.y + MINIMAP.h + 20;
    const overBar = labelScreenY < 70 || labelScreenY > 600;
    if (!overMinimap && !overBar) {
      const ly = w.y - w.r - 16;
      context.font = font(13, true);
      context.textAlign = 'center';
      context.fillStyle = PALETTE.text;
      context.fillText(w.name, w.x, ly);
      const status = w.scanned ? '◆ CHARTED' : '◇ UNCHARTED';
      context.font = font(11, true);
      context.fillStyle = w.scanned ? PALETTE.teal : PALETTE.amber;
      context.fillText(status, w.x, ly + 15);
    }
    if (w.relic && !w.relicTaken) {
      const pulse = 0.6 + 0.4 * Math.sin(now * 3);
      context.globalAlpha = pulse;
      context.fillStyle = PALETTE.gold;
      context.font = font(13, true);
      context.fillText('✦ RELIC', w.x, w.y + w.r + 22);
      context.globalAlpha = 1;
    }
    if (w.scanned && w.yieldLeft > 0 && w.yield !== 'none') {
      context.fillStyle = 'rgba(8, 14, 34, 0.7)';
      context.fillRect(w.x - 34, w.y + w.r + 26, 68, 6);
      context.fillStyle = w.yield === 'fuel' ? PALETTE.fuel : PALETTE.gold;
      context.fillRect(w.x - 34, w.y + w.r + 26, 68 * (w.yieldLeft / (w.yieldAmount || 1)), 6);
    }
  }

  function drawStation(w, now) {
    const r = w.r;
    context.save();
    context.translate(w.x, w.y);
    context.rotate(now * 0.08);
    context.strokeStyle = PALETTE.hull;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.hullDark;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    context.stroke();
    for (let i = 0; i < 4; i += 1) {
      context.rotate(Math.PI / 2);
      context.beginPath();
      context.moveTo(0, r * 0.62);
      context.lineTo(0, r);
      context.stroke();
    }
    context.rotate(-now * 0.08);
    context.fillStyle = '#2c4a72';
    context.beginPath();
    context.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cockpit;
    context.beginPath();
    context.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    context.fill();
    // Dock lights.
    const blink = Math.sin(now * 4) > 0;
    context.fillStyle = blink ? PALETTE.gold : '#7a5a20';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      context.beginPath();
      context.arc(Math.cos(a) * r, Math.sin(a) * r, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    const labelScreenY = w.y - cam.y - r - 16;
    const labelScreenX = w.x - cam.x;
    const overMinimap = labelScreenX > MINIMAP.x - 110 && labelScreenX < MINIMAP.x + MINIMAP.w + 110
      && labelScreenY > MINIMAP.y - 40 && labelScreenY < MINIMAP.y + MINIMAP.h + 20;
    const overBar = labelScreenY < 70 || labelScreenY > 600;
    if (!overMinimap && !overBar) {
      context.font = font(13, true);
      context.textAlign = 'center';
      context.fillStyle = PALETTE.text;
      context.fillText(w.name, w.x, w.y - r - 16);
      context.font = font(11, true);
      context.fillStyle = PALETTE.teal;
      context.fillText('◆ HOME · DOCK TO REFUEL + REPAIR', w.x, w.y - r - 1);
    }
  }

  function drawShip(state, now, thrusting) {
    const s = state.ship;
    if (s.invuln > 0 && Math.floor(now * 10) % 2 === 0) return; // blink while invulnerable
    context.save();
    context.translate(s.x, s.y);
    context.rotate(s.angle);
    // Engine glow + flame.
    if (thrusting) {
      const flick = 12 + Math.sin(now * 47) * 4 + Math.random() * 5;
      const flame = context.createLinearGradient(-14, 0, -14 - flick - 14, 0);
      flame.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
      flame.addColorStop(0.4, 'rgba(255, 179, 71, 0.8)');
      flame.addColorStop(1, 'rgba(255, 122, 107, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-14, -4);
      context.lineTo(-14 - flick - 12, 0);
      context.lineTo(-14, 4);
      context.closePath();
      context.fill();
    }
    const glow = context.createRadialGradient(-10, 0, 2, -10, 0, 26);
    glow.addColorStop(0, thrusting ? 'rgba(255, 179, 71, 0.5)' : 'rgba(255, 179, 71, 0.18)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(-10, 0, 26, 0, Math.PI * 2);
    context.fill();
    // Hull: a sleek dart, not a triangle.
    const hull = context.createLinearGradient(0, -12, 0, 12);
    hull.addColorStop(0, '#e8f0ff');
    hull.addColorStop(0.5, PALETTE.hull);
    hull.addColorStop(1, PALETTE.hullDark);
    context.fillStyle = hull;
    context.beginPath();
    context.moveTo(22, 0);
    context.lineTo(4, -6);
    context.lineTo(-8, -15);
    context.lineTo(-13, -15);
    context.lineTo(-10, -5);
    context.lineTo(-16, -4);
    context.lineTo(-16, 4);
    context.lineTo(-10, 5);
    context.lineTo(-13, 15);
    context.lineTo(-8, 15);
    context.lineTo(4, 6);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(10, 16, 34, 0.6)';
    context.lineWidth = 1;
    context.stroke();
    // Cockpit glass.
    context.fillStyle = PALETTE.cockpit;
    context.beginPath();
    context.ellipse(8, 0, 7, 4.2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.75)';
    context.beginPath();
    context.ellipse(10, -1.4, 3, 1.6, 0, 0, Math.PI * 2);
    context.fill();
    // Amber wing stripes + survey dish.
    context.strokeStyle = PALETTE.amber;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-8, -13);
    context.lineTo(2, -6);
    context.moveTo(-8, 13);
    context.lineTo(2, 6);
    context.stroke();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(-2, -9, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Speed lines: at high velocity the stars streak past the hull.
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > 300) {
      const k = (speed - 300) / 130;
      const bx = -s.vx / speed;
      const by = -s.vy / speed;
      const px = -by;
      const py = bx;
      context.save();
      context.strokeStyle = `rgba(234, 242, 255, ${0.35 * k})`;
      context.lineWidth = 1.5;
      for (let i = 0; i < 6; i += 1) {
        const off = (i - 2.5) * 14 + Math.sin(now * 9 + i * 2.4) * 4;
        const along = 26 + ((i * 37) % 40);
        const len = 14 + k * 22;
        context.beginPath();
        context.moveTo(s.x + bx * along + px * off, s.y + by * along + py * off);
        context.lineTo(s.x + bx * (along + len) + px * off, s.y + by * (along + len) + py * off);
        context.stroke();
      }
      context.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawScanPulse(state) {
    const p = state.scanPulse;
    if (!p) return;
    const k = p.t / 1.1;
    context.save();
    // Discovery flash: a soft glow that blooms out of the scanned world.
    const flash = context.createRadialGradient(p.x, p.y, p.r * 0.4, p.x, p.y, p.r + k * 260);
    flash.addColorStop(0, `rgba(79, 216, 199, ${0.22 * (1 - k)})`);
    flash.addColorStop(1, 'rgba(79, 216, 199, 0)');
    context.fillStyle = flash;
    context.beginPath();
    context.arc(p.x, p.y, p.r + k * 260, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = Math.max(0, 1 - k);
    context.strokeStyle = PALETTE.scanRing;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(p.x, p.y, p.r + k * 260, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(79, 216, 199, 0.5)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(p.x, p.y, p.r + k * 180, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function drawClickTarget(state) {
    if (!state.clickTarget) return;
    const t = state.clickTarget;
    const pulse = 6 + Math.sin(performance.now() / 300) * 2;
    context.save();
    context.strokeStyle = PALETTE.amber;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(t.x, t.y, 10 + pulse, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(t.x - 16, t.y);
    context.lineTo(t.x - 6, t.y);
    context.moveTo(t.x + 6, t.y);
    context.lineTo(t.x + 16, t.y);
    context.moveTo(t.x, t.y - 16);
    context.lineTo(t.x, t.y - 6);
    context.moveTo(t.x, t.y + 6);
    context.lineTo(t.x, t.y + 16);
    context.stroke();
    context.restore();
  }

  // ---- screen space (HUD) ----

  function chip(x, y, label, value, color) {
    context.font = font(12, true);
    context.fillStyle = PALETTE.muted;
    context.textAlign = 'left';
    context.fillText(label, x, y);
    context.font = font(17, true);
    context.fillStyle = color || PALETTE.text;
    context.fillText(value, x, y + 20);
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, 62);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 62, VIEW.width, 1);
    text('KESTREL', 24, 24, 19, PALETTE.text, 'left', true);
    text('SURVEY OF THE VEYL REACH', 24, 46, 12, PALETTE.muted, 'left', true);
    const charted = state.charted;
    const total = state.worlds.filter((w) => w.id !== 'haven').length;
    text(`CHARTED ${charted}/${total}   RELICS ${state.relics}/3   TIME ${fmtTime(state.elapsed)}`, 300, 24, 14, PALETTE.text, 'left', true);
    text(state.deepScan ? 'DEEP SCAN READY — THE HOLLOW STAR AWAITS' : 'Find 3 relics to unlock the Deep Scan', 300, 46, 12, state.deepScan ? PALETTE.gold : PALETTE.muted, 'left', true);
    const s = state.ship;
    chip(760, 18, 'ORE', String(Math.floor(state.ore)), PALETTE.gold);
    chip(850, 18, 'FUEL', `${Math.floor(s.fuel)}`, s.fuel < 20 ? PALETTE.logBad : PALETTE.fuel);
    chip(940, 18, 'HULL', `${Math.floor(s.hull)}`, s.hull < 35 ? PALETTE.logBad : PALETTE.hullBar);
    chip(1030, 18, 'CREDITS', `${Math.floor(state.score)} cr`, PALETTE.text);
    // Fuel bar under the chips.
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(760, 48, 380, 5);
    context.fillStyle = s.fuel < 20 ? PALETTE.logBad : PALETTE.fuel;
    context.fillRect(760, 48, 380 * (s.fuel / SHIP.fuelMax), 5);
  }

  function drawLog(state) {
    const x = 972;
    const y = 76;
    const w = 284;
    const h = 300;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, w, h);
    text('DISCOVERY LOG', x + 14, y + 24, 13, PALETTE.amber, 'left', true);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(x + 14, y + 32, w - 28, 1);
    let cy = y + 52;
    for (const entry of state.log.slice(0, 4)) {
      context.font = font(12.5);
      const lines = wrapText(context, entry.text, w - 28);
      const color = entry.kind === 'good' ? PALETTE.logGood : entry.kind === 'warn' ? PALETTE.logWarn : entry.kind === 'bad' ? PALETTE.logBad : PALETTE.text;
      context.fillStyle = PALETTE.dim;
      context.font = font(10.5, true);
      context.textAlign = 'left';
      context.fillText(`T+${fmtTime(entry.t)}`, x + 14, cy);
      cy += 14;
      context.font = font(12.5);
      context.fillStyle = color;
      for (const line of lines.slice(0, 3)) {
        context.fillText(line, x + 14, cy);
        cy += 14;
      }
      cy += 8;
      if (cy > y + h - 12) break;
    }
    if (state.log.length === 0) {
      text('Nothing found yet. Fly to a world and press E to scan.', x + 14, y + 60, 12.5, PALETTE.muted, 'left');
    }
  }

  function drawMinimap(state) {
    const { x, y, w, h } = MINIMAP;
    text('VEYL REACH — SYSTEM MAP', x, y - 8, 11, PALETTE.muted, 'left', true);
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, w, h);
    // Belt.
    context.strokeStyle = 'rgba(157, 180, 216, 0.35)';
    context.beginPath();
    context.ellipse(x + BELT.x * sx, y + BELT.y * sy, BELT.rx * sx, BELT.ry * sy, 0, 0, Math.PI * 2);
    context.stroke();
    for (const wd of state.worlds) {
      if (!wd.revealed) continue;
      const px = x + wd.x * sx;
      const py = y + wd.y * sy;
      context.fillStyle = wd.scanned ? PALETTE.teal : PALETTE.amber;
      context.beginPath();
      context.arc(px, py, wd.id === 'haven' ? 4 : 3.5, 0, Math.PI * 2);
      context.fill();
      if (wd.id === 'hollow') {
        context.strokeStyle = '#b48cff';
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(px, py, 7, 0, Math.PI * 2);
        context.stroke();
      }
    }
    // Ship.
    const px = x + state.ship.x * sx;
    const py = y + state.ship.y * sy;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(px, py, 3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.amber;
    context.beginPath();
    context.arc(px, py, 5.5, 0, Math.PI * 2);
    context.stroke();
    // Camera viewport rect.
    context.strokeStyle = 'rgba(234, 242, 255, 0.35)';
    context.strokeRect(x + cam.x * sx, y + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
  }

  function drawBottomBar(state) {
    const s = state.ship;
    const cx = VIEW.width / 2;
    // Hull bar.
    text('HULL', cx - 210, 668, 11, PALETTE.muted, 'left', true);
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(cx - 160, 658, 150, 9);
    context.fillStyle = s.hull < 35 ? PALETTE.logBad : PALETTE.hullBar;
    context.fillRect(cx - 160, 658, 150 * (s.hull / SHIP.hullMax), 9);
    text('FUEL', cx + 10, 668, 11, PALETTE.muted, 'left', true);
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(cx + 60, 658, 150, 9);
    context.fillStyle = s.fuel < 20 ? PALETTE.logBad : PALETTE.fuel;
    context.fillRect(cx + 60, 658, 150 * (s.fuel / SHIP.fuelMax), 9);
    const speed = Math.hypot(s.vx, s.vy);
    text(`VEL ${Math.round(speed)}`, cx + 230, 668, 11, PALETTE.muted, 'left', true);
    text('WASD thrust · Click to fly · E scan · R rescue tug (25 cr) · P pause · M mute', cx, 696, 12, PALETTE.dim, 'center');
  }

  function drawPrompt(state) {
    const s = state.ship;
    const near = state.nearest;
    let msg = null;
    let color = PALETTE.text;
    if (state.docked) {
      msg = 'DOCKED AT HAVEN — refuelling + repairing…';
      color = PALETTE.teal;
    } else if (state.mining && state.miningWorld) {
      msg = `MINING ${state.miningWorld.name} — ${state.miningWorld.yield === 'fuel' ? 'FUEL' : 'ORE'} ${Math.ceil(state.miningWorld.yieldLeft)} left`;
      color = PALETTE.gold;
    } else if (near && near.gap < SHIP.scanRange) {
      msg = near.world.scanned
        ? `${near.world.name} — charted. Hold orbit to mine what is left.`
        : `[E] SCAN ${near.world.name} — ${near.world.value} cr survey`;
      color = near.world.scanned ? PALETTE.muted : PALETTE.amber;
    } else if (s.fuel < 10 && !state.docked) {
      msg = state.score >= 25 ? '[R] RESCUE TUG — 25 cr to tow you home' : 'FUEL CRITICAL — drift to Haven or mine ice on THALEA';
      color = PALETTE.logBad;
    }
    if (msg) {
      context.font = font(15, true);
      const w = context.measureText(msg).width + 28;
      context.fillStyle = PALETTE.panel;
      context.fillRect((VIEW.width - w) / 2, 622, w, 30);
      context.strokeStyle = PALETTE.panelEdge;
      context.strokeRect((VIEW.width - w) / 2, 622, w, 30);
      text(msg, VIEW.width / 2, 643, 15, color, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(4, 6, 26, 0.72)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x, y, PANEL.width, height);
    context.font = font(44);
    context.textAlign = 'center';
    context.fillStyle = PALETTE.text;
    context.fillText(title, VIEW.width / 2, y + 74);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const isHead = line.startsWith('##');
      const body = isHead ? line.slice(2) : line;
      text(body, VIEW.width / 2, y + PANEL.top + i * PANEL.line, isHead ? 19 : 16, isHead ? PALETTE.amber : PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 34, 17, PALETTE.gold, 'center', true);
  }

  /** Paint one frame: the field in world space, then the HUD in screen space. */
  function draw(state, screen, best, now, thrusting, clickTarget) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    cameraFor(state);
    context.save();
    context.translate(-cam.x, -cam.y);
    drawBackdrop();
    for (const w of state.worlds) {
      if (!w.revealed) continue;
      if (w.kind === 'station') drawStation(w, now);
      else drawPlanet(w, now);
    }
    for (const a of state.asteroids) drawAsteroid(a);
    drawParticles(state);
    drawScanPulse(state);
    drawClickTarget({ clickTarget });
    drawShip(state, now, thrusting);
    context.restore();

    // HUD (screen space).
    if (screen === SCREEN_TITLE) {
      drawTopBar(state);
      drawLog(state);
      drawMinimap(state);
      drawPanel('STARLIGHT PROSPECTOR', [
        '##A survey of the Veyl Reach',
        'Fly the survey ship KESTREL. Chart 5 worlds,',
        'recover 3 relics, and wake the Hollow Star.',
        'Thrust burns fuel — dock at Haven to refuel,',
        'mine ice on THALEA when the tanks run low.',
        '',
        'WASD / arrows — thrust    Click — fly there',
        'E — scan a world    R — rescue tug (25 cr)',
      ], best > 0 ? `Best survey ${Math.floor(best)} cr — press Space or click to launch` : 'Press Space or click to launch', PALETTE.amber);
      return;
    }
    drawTopBar(state);
    drawLog(state);
    drawMinimap(state);
    drawBottomBar(state);
    if (screen === SCREEN_PLAY) drawPrompt(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The Reach will wait. Your fuel will not.'], 'Press P to resume', PALETTE.teal);
    } else if (screen === SCREEN_OVER) {
      drawPanel('KESTREL LOST', [
        `##${state.overReason === 'hull' ? 'Hull failure in the Shattered Choir.' : 'The survey ends here.'}`,
        `Charted ${state.charted} of 6 worlds · ${Math.floor(state.ore)} ore · ${state.relics}/3 relics`,
        `Survey value ${Math.floor(state.score)} cr in ${fmtTime(state.elapsed)}`,
        `Best survey ${Math.floor(best)} cr`,
      ], 'Press Space or click to fly again', PALETTE.coral);
    } else if (screen === SCREEN_COMPLETE) {
      drawPanel('SURVEY COMPLETE', [
        '##Every world in the Veyl Reach is charted.',
        `The Hollow Star opened its door. ${Math.floor(state.ore)} ore, ${state.relics}/3 relics,`,
        `survey value ${Math.floor(state.score)} cr in ${fmtTime(state.elapsed)} —`,
        `the finest chart the Reach has ever seen.`,
        `Best survey ${Math.floor(best)} cr`,
      ], 'Press Space or click to fly again', PALETTE.gold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize };
}
