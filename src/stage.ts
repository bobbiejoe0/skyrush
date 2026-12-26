import { Sky } from './sky';

export interface Scene {
  update(dt: number, t: number): void;
  render(c: CanvasRenderingContext2D, t: number): void;
  pointer?(x: number, y: number): void;
  resize?(w: number, h: number): void;
}

/**
 * Owns the full-screen canvas and the requestAnimationFrame loop.
 * The sky always renders; an optional scene (aim round, duel) draws on top.
 */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly sky = new Sky();
  scene: Scene | null = null;
  w = 0;
  h = 0;
  private last = 0;
  private t = 0;
  private running = false;
  fps = 60;
  /** Backing-store scale. Drops automatically on slow devices to protect frame rate. */
  private quality = Math.min(window.devicePixelRatio || 1, 2);
  private slowFrames = 0;

  constructor(parent: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'stage';
    parent.prepend(this.canvas);
    this.ctx = this.canvas.getContext('2d', { alpha: false })!;
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.scene?.pointer) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      this.scene.pointer(e.clientX - rect.left, e.clientY - rect.top);
    });
    this.resize();
  }

  resize() {
    // Cap the backing store at 2x: crisp on phones without burning fill-rate on 3x screens.
    const dpr = this.quality;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sky.resize(this.w, this.h, this.ctx);
    this.scene?.resize?.(this.w, this.h);
  }

  setScene(scene: Scene | null) {
    this.scene = scene;
    scene?.resize?.(this.w, this.h);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const frame = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000); // clamp after tab switches
      this.last = now;
      this.t += dt;
      if (dt > 0) this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
      // Adaptive quality: after ~1.5s below 50fps, render at a lower resolution (min 1x).
      if (this.fps < 50 && this.quality > 1) {
        if (++this.slowFrames > 90) {
          this.quality = Math.max(1, this.quality - 0.5);
          this.slowFrames = 0;
          this.fps = 60;
          this.resize();
        }
      } else this.slowFrames = 0;
      this.sky.update(dt);
      this.scene?.update(dt, this.t);
      this.sky.render(this.ctx, this.t);
      this.scene?.render(this.ctx, this.t);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
