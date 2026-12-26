import { bgCloudSprite } from './art';
import { settings } from './settings';

interface Layer {
  x: number;
  y: number;
  scale: number;
  speed: number;
  variant: number;
  alpha: number;
}

/** Animated dawn sky with parallax cloud layers. Shared by menus, kiosk attract loop and gameplay. */
export class Sky {
  private clouds: Layer[] = [];
  private stars: { x: number; y: number; r: number; p: number }[] = [];
  private w = 0;
  private h = 0;
  private backdrop: HTMLCanvasElement | null = null;

  constructor(private intensity = 1) {}

  resize(w: number, h: number, _c?: CanvasRenderingContext2D) {
    this.w = w;
    this.h = h;
    // The gradient and sun glow never change, so paint them once into an offscreen canvas
    // (at CSS resolution; it is smooth enough to upscale) and blit it each frame.
    const bd = document.createElement('canvas');
    bd.width = Math.max(1, Math.round(w));
    bd.height = Math.max(1, Math.round(h));
    const b = bd.getContext('2d')!;
    const g = b.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0d1033');
    g.addColorStop(0.45, '#2b2a7a');
    g.addColorStop(0.78, '#7a4a9c');
    g.addColorStop(1, '#ff9a7a');
    b.fillStyle = g;
    b.fillRect(0, 0, w, h);
    const sun = b.createRadialGradient(w * 0.72, h * 1.02, 0, w * 0.72, h * 1.02, h * 0.7);
    sun.addColorStop(0, 'rgba(255,201,77,0.55)');
    sun.addColorStop(1, 'rgba(255,201,77,0)');
    b.fillStyle = sun;
    b.fillRect(0, 0, w, h);
    this.backdrop = bd;
    const count = Math.round(Math.min(14, 6 + (w * h) / 120_000) * this.intensity);
    this.clouds = Array.from({ length: count }, (_, i) => {
      const depth = (i % 3) + 1;
      return {
        x: Math.random() * w,
        y: h * (0.15 + Math.random() * 0.8),
        scale: (0.35 + depth * 0.25) * Math.min(1.4, Math.max(0.6, w / 900)),
        speed: 6 + depth * 10,
        variant: i % 6,
        alpha: 0.12 + depth * 0.1,
      };
    });
    this.clouds.sort((a, b) => a.scale - b.scale);
    this.stars = Array.from({ length: Math.round((w * h) / 9000) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.5,
      r: Math.random() * 1.4 + 0.3,
      p: Math.random() * Math.PI * 2,
    }));
  }

  update(dt: number) {
    if (settings.reducedMotion) return;
    for (const cl of this.clouds) {
      cl.x -= cl.speed * dt;
      const size = 256 * cl.scale;
      if (cl.x < -size) {
        cl.x = this.w + size * 0.2;
        cl.y = this.h * (0.15 + Math.random() * 0.8);
      }
    }
  }

  render(c: CanvasRenderingContext2D, t: number) {
    if (this.backdrop) c.drawImage(this.backdrop, 0, 0, this.w, this.h);
    else {
      c.fillStyle = '#0d1033';
      c.fillRect(0, 0, this.w, this.h);
    }
    c.fillStyle = '#ffffff';
    const twinkle = !settings.reducedMotion;
    for (const s of this.stars) {
      c.globalAlpha = 0.35 + (twinkle ? 0.35 * Math.sin(t * 1.5 + s.p) : 0.2);
      c.fillRect(s.x, s.y, s.r, s.r);
    }
    for (const cl of this.clouds) {
      c.globalAlpha = cl.alpha;
      const size = 256 * cl.scale;
      c.drawImage(bgCloudSprite(cl.variant), cl.x - size / 2, cl.y - size / 2, size, size);
    }
    c.globalAlpha = 1;
  }
}
