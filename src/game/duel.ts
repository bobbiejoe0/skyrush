import { puffSprite, PALETTE } from '../art';
import { sfx } from '../audio';
import type { Scene } from '../stage';
import { LIMITS } from '../../shared/rules';

/**
 * Sudden-death duel: five single targets appear one at a time after a random delay.
 * The total reaction time (plus a 250 ms penalty per stray tap) decides a tie for first place.
 */
export class DuelRound implements Scene {
  totalMs = 0;
  done = false;
  hitsLeft: number = LIMITS.duelTargets;
  private wait = 1.2;
  private target: { x: number; y: number; r: number; shownAt: number } | null = null;
  private clock = 0;
  private w = 800;
  private h = 600;
  private flash = 0;

  constructor(
    private rand: () => number,
    private onProgress: (hitsLeft: number, totalMs: number) => void,
  ) {}

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
  }

  update(dt: number) {
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.done || this.target) return;
    this.wait -= dt;
    if (this.wait <= 0) {
      const r = Math.max(34, Math.min(this.w, this.h) * 0.08);
      this.target = {
        x: r + 20 + this.rand() * (this.w - 2 * r - 40),
        y: 140 + r + this.rand() * Math.max(10, this.h - 2 * r - 180),
        r,
        shownAt: this.clock,
      };
    }
  }

  /** Centre of the visible target (used by automated tests). */
  botPick(): { x: number; y: number } | null {
    return this.target ? { x: this.target.x, y: this.target.y } : null;
  }

  pointer(x: number, y: number) {
    if (this.done) return;
    if (!this.target || Math.hypot(x - this.target.x, y - this.target.y) > this.target.r * 1.1) {
      this.totalMs += 250; // stray or early tap penalty
      sfx.miss();
      this.flash = 1;
      this.onProgress(this.hitsLeft, this.totalMs);
      return;
    }
    this.totalMs += Math.round((this.clock - this.target.shownAt) * 1000);
    this.target = null;
    this.hitsLeft--;
    sfx.hit(LIMITS.duelTargets - this.hitsLeft);
    this.wait = 0.6 + this.rand() * 1.2;
    if (this.hitsLeft <= 0) this.done = true;
    this.onProgress(this.hitsLeft, this.totalMs);
  }

  render(c: CanvasRenderingContext2D) {
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,107,122,${this.flash * 0.25})`;
      c.fillRect(0, 0, this.w, this.h);
    }
    if (!this.target) return;
    const { x, y, r } = this.target;
    const size = r * 2.2;
    c.drawImage(puffSprite(), x - size / 2, y - size / 2, size, size);
    c.strokeStyle = PALETTE.gold;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x, y, r * 1.15, 0, Math.PI * 2);
    c.stroke();
  }
}
