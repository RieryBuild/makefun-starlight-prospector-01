// Procedural art, painted once at world creation: every planet texture and
// the nebula + starfield backdrops are offscreen canvases, so the frame
// loop only blits them. No image files, no network — the art is code.
import { PALETTE } from './config.js';
import { int, range } from './random.js';

/** A canvas with a 2d context, sized for a planet of radius r plus a glow margin. */
function planetCanvas(r) {
  const margin = Math.ceil(r * 0.45) + 8;
  const size = (r + margin) * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, size, margin, cx: size / 2, cy: size / 2 };
}

function disc(ctx, cx, cy, r, fill) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function atmosphere(ctx, cx, cy, r, color) {
  const glow = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.45);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55;
  disc(ctx, cx, cy, r * 1.45, glow);
  ctx.globalAlpha = 1;
}

function craters(ctx, cx, cy, r, random, count) {
  for (let i = 0; i < count; i += 1) {
    const a = random() * Math.PI * 2;
    const d = Math.sqrt(random()) * r * 0.82;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const cr = r * (0.05 + random() * 0.11);
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - cr * 0.18, y - cr * 0.18, cr * 0.82, Math.PI * 0.9, Math.PI * 1.7);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = Math.max(1, cr * 0.16);
    ctx.stroke();
  }
}

function cracks(ctx, cx, cy, r, random, count, color, width, glow) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (glow) ctx.shadowColor = color;
  if (glow) ctx.shadowBlur = 10;
  for (let i = 0; i < count; i += 1) {
    let a = random() * Math.PI * 2;
    let x = cx + Math.cos(a) * r * (0.2 + random() * 0.6);
    let y = cy + Math.sin(a) * r * (0.2 + random() * 0.6);
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 3 + Math.floor(random() * 4);
    for (let s = 0; s < steps; s += 1) {
      a += (random() - 0.5) * 1.6;
      const len = r * (0.12 + random() * 0.22);
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function bands(ctx, cx, cy, r, random, colors) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  let y = cy - r;
  let i = 0;
  while (y < cy + r) {
    const h = r * (0.10 + random() * 0.16);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(cx - r, y, r * 2, h + 1);
    // Wavy band edge.
    ctx.beginPath();
    ctx.moveTo(cx - r, y + h);
    for (let x = cx - r; x <= cx + r; x += 14) {
      ctx.lineTo(x, y + h + Math.sin(x * 0.05 + i) * 3);
    }
    ctx.lineTo(cx + r, y + h + 8);
    ctx.lineTo(cx - r, y + h + 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    y += h;
    i += 1;
  }
  ctx.restore();
}

function blobs(ctx, cx, cy, r, random, count, colors, alpha) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i += 1) {
    const a = random() * Math.PI * 2;
    const d = Math.sqrt(random()) * r * 0.85;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const br = r * (0.08 + random() * 0.2);
    ctx.beginPath();
    ctx.ellipse(x, y, br, br * (0.5 + random() * 0.5), random() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Paint one planet's texture. Returns {canvas, size, margin} or null for the station (drawn live). */
export function makePlanetTexture(world, random) {
  const r = world.r;
  const { canvas, ctx, cx, cy } = planetCanvas(r);
  switch (world.kind) {
    case 'lava': {
      const base = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      base.addColorStop(0, '#4a2418');
      base.addColorStop(0.6, '#2a140d');
      base.addColorStop(1, '#160a07');
      disc(ctx, cx, cy, r, base);
      blobs(ctx, cx, cy, r, random, 26, ['#5c2a16', '#3a1a10', '#6b3018'], 0.5);
      cracks(ctx, cx, cy, r, random, 9, '#ff6a2a', 2.5, true);
      cracks(ctx, cx, cy, r, random, 5, '#ffd166', 1.5, true);
      atmosphere(ctx, cx, cy, r, 'rgba(255,106,42,0.35)');
      break;
    }
    case 'ice': {
      const base = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      base.addColorStop(0, '#e8f4ff');
      base.addColorStop(0.55, '#a8c8e8');
      base.addColorStop(1, '#5f87b8');
      disc(ctx, cx, cy, r, base);
      blobs(ctx, cx, cy, r, random, 18, ['#cfe6ff', '#8fb4d8', '#ffffff'], 0.55);
      cracks(ctx, cx, cy, r, random, 12, 'rgba(38, 78, 128, 0.75)', 1.4, false);
      atmosphere(ctx, cx, cy, r, 'rgba(159, 232, 255, 0.4)');
      break;
    }
    case 'moon': {
      const base = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      base.addColorStop(0, '#b9bec9');
      base.addColorStop(0.6, '#878d9b');
      base.addColorStop(1, '#565c6a');
      disc(ctx, cx, cy, r, base);
      blobs(ctx, cx, cy, r, random, 14, ['#9aa0ad', '#767c8a'], 0.5);
      craters(ctx, cx, cy, r, random, 22);
      atmosphere(ctx, cx, cy, r, 'rgba(200, 212, 232, 0.25)');
      break;
    }
    case 'gas': {
      bands(ctx, cx, cy, r, random, ['#d8a05a', '#b97f45', '#e8c88f', '#a86f3d', '#e0b878']);
      // The great storm: an oval eye in the southern bands.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.18, cy + r * 0.42, r * 0.34, r * 0.16, -0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#c65a3a';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.18, cy + r * 0.42, r * 0.22, r * 0.09, -0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#e0784f';
      ctx.fill();
      ctx.restore();
      atmosphere(ctx, cx, cy, r, 'rgba(216, 160, 90, 0.35)');
      break;
    }
    case 'jungle': {
      const base = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      base.addColorStop(0, '#3f7a44');
      base.addColorStop(0.6, '#24512e');
      base.addColorStop(1, '#122b1a');
      disc(ctx, cx, cy, r, base);
      blobs(ctx, cx, cy, r, random, 30, ['#5da864', '#2c6b3a', '#7cc47f', '#1d4a28'], 0.6);
      // Cloud swirls.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 7; i += 1) {
        const y = cy - r + random() * r * 2;
        ctx.beginPath();
        ctx.ellipse(cx + (random() - 0.5) * r, y, r * (0.5 + random() * 0.4), r * 0.08, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      atmosphere(ctx, cx, cy, r, 'rgba(125, 220, 160, 0.35)');
      break;
    }
    case 'hollow': {
      const base = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      base.addColorStop(0, '#0a0618');
      base.addColorStop(0.7, '#05030c');
      base.addColorStop(1, '#000000');
      disc(ctx, cx, cy, r, base);
      // The door: a vertical slit of light across the dark star.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const slit = ctx.createLinearGradient(cx - 6, cy, cx + 6, cy);
      slit.addColorStop(0, 'rgba(190,140,255,0)');
      slit.addColorStop(0.5, 'rgba(220,190,255,0.95)');
      slit.addColorStop(1, 'rgba(190,140,255,0)');
      ctx.fillStyle = slit;
      ctx.fillRect(cx - 7, cy - r, 14, r * 2);
      ctx.restore();
      atmosphere(ctx, cx, cy, r, 'rgba(150, 100, 255, 0.55)');
      break;
    }
    default:
      return null;
  }
  return { canvas, size: canvas.width, margin: Math.ceil(r * 0.45) + 8 };
}

/** The deep-space backdrop for the whole system, painted once. */
export function makeNebula(width, height, random) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PALETTE.spaceDeep;
  ctx.fillRect(0, 0, width, height);
  const blobsDef = [
    { x: 0.22, y: 0.28, r: 0.42, c: 'rgba(14, 58, 74, 0.68)' },
    { x: 0.78, y: 0.22, r: 0.36, c: 'rgba(42, 27, 82, 0.72)' },
    { x: 0.62, y: 0.78, r: 0.44, c: 'rgba(87, 35, 63, 0.62)' },
    { x: 0.15, y: 0.85, r: 0.3, c: 'rgba(14, 58, 74, 0.58)' },
    { x: 0.45, y: 0.55, r: 0.3, c: 'rgba(42, 27, 82, 0.52)' },
  ];
  for (const b of blobsDef) {
    const g = ctx.createRadialGradient(width * b.x, height * b.y, 0, width * b.x, height * b.y, width * b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  // Dust lanes: faint dark wisps across the teal cloud.
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    const y = random() * height;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(width * 0.3, y + range(random, -90, 90), width * 0.7, y + range(random, -90, 90), width, y + range(random, -60, 60));
    ctx.strokeStyle = '#02040d';
    ctx.lineWidth = 18 + random() * 30;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Distant bodies: far planets and a comet, clearly backdrop — small, dim,
  // unlabelled, never interactive. They give the Reach depth behind the play.
  const farBodies = [
    { x: 0.08, y: 0.62, r: 16, c1: '#3a4a6b', c2: '#1c2742' },
    { x: 0.88, y: 0.68, r: 12, c1: '#6b4a3a', c2: '#3a241c' },
    { x: 0.55, y: 0.08, r: 9, c1: '#4a6b5a', c2: '#24382c' },
  ];
  for (const b of farBodies) {
    const bx = b.x * width;
    const by = b.y * height;
    const g = ctx.createRadialGradient(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.1, bx, by, b.r);
    g.addColorStop(0, b.c1);
    g.addColorStop(1, b.c2);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.6;
  const comet = ctx.createLinearGradient(width * 0.3, height * 0.15, width * 0.38, height * 0.22);
  comet.addColorStop(0, 'rgba(238, 244, 255, 0.9)');
  comet.addColorStop(1, 'rgba(238, 244, 255, 0)');
  ctx.strokeStyle = comet;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width * 0.3, height * 0.15);
  ctx.lineTo(width * 0.38, height * 0.22);
  ctx.stroke();
  ctx.globalAlpha = 1;
  return canvas;
}

/** Stars across the whole system, painted once. Returns the canvas. */
export function makeStarfield(width, height, random, count) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < count; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const r = 0.5 + random() * 1.4;
    ctx.globalAlpha = 0.35 + random() * 0.65;
    ctx.fillStyle = random() < 0.82 ? PALETTE.starWhite : PALETTE.starWarm;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (random() < 0.06) {
      // Bright star with a cross flare.
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = PALETTE.starWhite;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 7, y);
      ctx.lineTo(x + 7, y);
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x, y + 7);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

export { int, range };
