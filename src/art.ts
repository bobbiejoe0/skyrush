// Original procedural art for Sky Rush. Everything is drawn in code (canvas paths and gradients);
// expensive shapes are rendered once into offscreen sprites so the game loop only blits images.

export const PALETTE = {
  night: '#0d1033',
  indigo: '#1d1f5e',
  dusk: '#3b2f86',
  teal: '#2ec4d6',
  sky: '#7fd8ff',
  cream: '#fff6e6',
  gold: '#ffc94d',
  coral: '#ff6b7a',
  mint: '#5cf2b5',
  storm: '#3a2457',
};

const SPRITE = 256;
const cache = new Map<string, HTMLCanvasElement>();

function sprite(key: string, draw: (c: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  let cv = cache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = SPRITE;
    const c = cv.getContext('2d')!;
    draw(c, SPRITE);
    cache.set(key, cv);
  }
  return cv;
}

function blob(c: CanvasRenderingContext2D, s: number, lumps: [number, number, number][]) {
  c.beginPath();
  for (const [x, y, r] of lumps) {
    c.moveTo(s * (x + r), s * y);
    c.arc(s * x, s * y, s * r, 0, Math.PI * 2);
  }
}

const CLOUD_LUMPS: [number, number, number][] = [
  [0.5, 0.56, 0.3],
  [0.3, 0.6, 0.2],
  [0.7, 0.6, 0.2],
  [0.4, 0.42, 0.2],
  [0.6, 0.44, 0.18],
];

/** Cloud puff target: soft white cloud with a faint bullseye that rewards precise taps. */
export function puffSprite(): HTMLCanvasElement {
  return sprite('puff', (c, s) => {
    c.save();
    c.shadowColor = 'rgba(127,216,255,0.9)';
    c.shadowBlur = s * 0.08;
    const g = c.createLinearGradient(0, s * 0.2, 0, s * 0.85);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#cfeeff');
    c.fillStyle = g;
    blob(c, s, CLOUD_LUMPS);
    c.fill();
    c.restore();
    // bottom shade
    c.save();
    blob(c, s, CLOUD_LUMPS);
    c.clip();
    c.fillStyle = 'rgba(120,170,230,0.25)';
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.86, s * 0.5, s * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // bullseye rings
    c.strokeStyle = 'rgba(46,196,214,0.55)';
    c.lineWidth = s * 0.018;
    for (const r of [0.2, 0.12]) {
      c.beginPath();
      c.arc(s * 0.5, s * 0.54, s * r, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = PALETTE.teal;
    c.beginPath();
    c.arc(s * 0.5, s * 0.54, s * 0.045, 0, Math.PI * 2);
    c.fill();
  });
}

/** Storm cell: a dark, crackling cloud. Hitting one costs points and breaks the combo. */
export function stormSprite(): HTMLCanvasElement {
  return sprite('storm', (c, s) => {
    c.save();
    c.shadowColor = 'rgba(255,107,122,0.85)';
    c.shadowBlur = s * 0.1;
    const g = c.createLinearGradient(0, s * 0.2, 0, s * 0.85);
    g.addColorStop(0, '#5a3d80');
    g.addColorStop(1, '#22163a');
    c.fillStyle = g;
    blob(c, s, CLOUD_LUMPS);
    c.fill();
    c.restore();
    // lightning bolt
    c.fillStyle = PALETTE.gold;
    c.beginPath();
    c.moveTo(s * 0.55, s * 0.3);
    c.lineTo(s * 0.4, s * 0.58);
    c.lineTo(s * 0.5, s * 0.58);
    c.lineTo(s * 0.43, s * 0.84);
    c.lineTo(s * 0.64, s * 0.5);
    c.lineTo(s * 0.53, s * 0.5);
    c.closePath();
    c.fill();
    // warning X marks
    c.strokeStyle = 'rgba(255,107,122,0.9)';
    c.lineWidth = s * 0.02;
    for (const [x, y] of [[0.27, 0.58], [0.74, 0.6]]) {
      c.beginPath();
      c.moveTo(s * (x - 0.03), s * (y - 0.03));
      c.lineTo(s * (x + 0.03), s * (y + 0.03));
      c.moveTo(s * (x + 0.03), s * (y - 0.03));
      c.lineTo(s * (x - 0.03), s * (y + 0.03));
      c.stroke();
    }
  });
}

/** Golden gust: rare, fast, worth triple. A spiralling ring of warm wind. */
export function gustSprite(): HTMLCanvasElement {
  return sprite('gust', (c, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const glow = c.createRadialGradient(cx, cy, 0, cx, cy, s * 0.48);
    glow.addColorStop(0, 'rgba(255,230,150,0.95)');
    glow.addColorStop(0.45, 'rgba(255,201,77,0.6)');
    glow.addColorStop(1, 'rgba(255,201,77,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, s, s);
    c.strokeStyle = '#fff4cf';
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      c.lineWidth = s * (0.035 - k * 0.008);
      c.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 3 + (k * Math.PI * 2) / 3;
        const r = s * (0.05 + (i / 60) * 0.3);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(cx, cy, s * 0.06, 0, Math.PI * 2);
    c.fill();
  });
}

/** Scout drone: drawn live because its rotors spin. */
export function drawDrone(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, reduced: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.sin(t * 3) * 0.08);
  // arms
  c.strokeStyle = '#c9d6ff';
  c.lineWidth = r * 0.12;
  c.lineCap = 'round';
  const arm = r * 0.78;
  for (const [dx, dy] of [[-1, -0.55], [1, -0.55], [-1, 0.55], [1, 0.55]]) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(dx * arm, dy * arm);
    c.stroke();
  }
  // rotors
  for (const [dx, dy] of [[-1, -0.55], [1, -0.55], [-1, 0.55], [1, 0.55]]) {
    c.save();
    c.translate(dx * arm, dy * arm);
    c.fillStyle = 'rgba(200,230,255,0.28)';
    c.beginPath();
    c.ellipse(0, 0, r * 0.42, r * 0.14, reduced ? 0 : t * 40, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8f1ff';
    c.beginPath();
    c.arc(0, 0, r * 0.07, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // body
  const body = c.createLinearGradient(0, -r * 0.4, 0, r * 0.4);
  body.addColorStop(0, '#8fe3ff');
  body.addColorStop(1, '#2a6fd6');
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(0, 0, r * 0.46, r * 0.34, 0, 0, Math.PI * 2);
  c.fill();
  // lens (precision centre)
  c.fillStyle = PALETTE.night;
  c.beginPath();
  c.arc(0, r * 0.04, r * 0.17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = Math.sin(t * 8) > 0 ? PALETTE.mint : PALETTE.teal;
  c.beginPath();
  c.arc(0, r * 0.04, r * 0.08, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Soft background cloud used by the parallax sky. */
export function bgCloudSprite(variant: number): HTMLCanvasElement {
  return sprite(`bg${variant}`, (c, s) => {
    const lumps: [number, number, number][] = [];
    let seed = variant * 9301 + 49297;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const n = 5 + Math.floor(rnd() * 3);
    // keep every lump inside the sprite so edges never clip (x +/- r stays within 0.04..0.96)
    for (let i = 0; i < n; i++) {
      const r = 0.1 + rnd() * 0.1;
      lumps.push([0.06 + r + rnd() * (0.88 - 2 * r), 0.5 + (rnd() - 0.5) * 0.14, r]);
    }
    const g = c.createLinearGradient(0, s * 0.3, 0, s * 0.75);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,214,230,0.55)');
    c.fillStyle = g;
    blob(c, s, lumps);
    c.fill();
  });
}

/** The Sky Rush mark: a swept wing cutting through a cloud. Original SVG. */
export const LOGO_SVG = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="lg-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc94d"/><stop offset="1" stop-color="#ff6b7a"/></linearGradient>
    <linearGradient id="lg-cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9fe2ff"/></linearGradient>
  </defs>
  <path d="M24 78c-10 0-16-7-16-15s7-15 16-14c3-11 13-18 24-17 8-11 25-13 35-4 12-1 23 9 22 22 8 2 13 9 12 17-1 7-7 11-14 11H24z" fill="url(#lg-cloud)"/>
  <path d="M10 92 L98 26 L76 64 L112 58 L30 104 L52 74 Z" fill="url(#lg-wing)" stroke="#0d1033" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
