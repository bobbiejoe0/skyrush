import { drawDrone, gustSprite, PALETTE, puffSprite, stormSprite } from '../art';
import { sfx } from '../audio';
import { settings } from '../settings';
import type { Scene } from '../stage';
import { hitPoints, ROUND, type TargetKind } from '../../shared/rules';

interface Target {
  kind: TargetKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  born: number;
  life: number;
  phase: number;
  dead: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface AimStats {
  score: number;
  hits: number;
  shots: number;
  streak: number;
  bestCombo: number;
  stormHits: number;
}

/**
 * The 40 second reflex round. Targets spawn from a seeded RNG so every player at an event
 * faces a fair, similar difficulty curve. Difficulty ramps: more targets, smaller, shorter-lived.
 */
export class AimRound implements Scene {
  stats: AimStats = { score: 0, hits: 0, shots: 0, streak: 0, bestCombo: 0, stormHits: 0 };
  elapsed = 0;
  done = false;
  private targets: Target[] = [];
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private spawnTimer = 0.3;
  private gustCooldown = 6;
  private shake = 0;
  private w = 800;
  private h = 600;
  private top = 90; // keep targets clear of the HUD

  constructor(
    private rand: () => number,
    private onChange: (s: AimStats, event?: 'hit' | 'miss' | 'storm' | 'gust') => void,
    private durationMs: number = ROUND.aimMs,
  ) {}

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.top = w < 600 ? 110 : 100;
  }

  private progress() {
    return Math.min(1, this.elapsed / (this.durationMs / 1000));
  }

  private baseRadius() {
    const m = Math.min(this.w, this.h);
    const p = this.progress();
    const r = m * (0.11 - 0.04 * p);
    return Math.max(this.w < 600 ? 30 : 34, Math.min(r, 86));
  }

  private spawn() {
    const p = this.progress();
    const roll = this.rand();
    let kind: TargetKind = 'puff';
    if (this.gustCooldown <= 0 && roll < 0.08) {
      kind = 'gust';
      this.gustCooldown = 5 + this.rand() * 3;
    } else if (this.elapsed > 4 && roll < 0.22) kind = 'storm';
    else if (roll < 0.22 + 0.15 + p * 0.15) kind = 'drone';
    const r = this.baseRadius() * (kind === 'gust' ? 0.7 : kind === 'drone' ? 0.85 : 1);
    const margin = r + 8;
    const x = margin + this.rand() * (this.w - margin * 2);
    const y = this.top + margin + this.rand() * Math.max(10, this.h - this.top - margin * 2 - 20);
    const speedScale = Math.min(this.w, 900) / 900;
    let vx = (this.rand() - 0.5) * 30 * speedScale;
    let vy = (this.rand() - 0.5) * 20 * speedScale;
    if (kind === 'drone') vx = (this.rand() < 0.5 ? -1 : 1) * (90 + p * 90) * speedScale;
    if (kind === 'gust') {
      vx = (this.rand() < 0.5 ? -1 : 1) * 200 * speedScale;
      vy = (this.rand() - 0.5) * 120 * speedScale;
    }
    const life = kind === 'gust' ? 1.4 : (kind === 'storm' ? 2.6 : 2.4) - p * 0.9;
    this.targets.push({ kind, x, y, vx, vy, r, born: this.elapsed, life, phase: this.rand() * 6.28, dead: false });
  }

  update(dt: number) {
    if (this.done) {
      this.tickFx(dt);
      return;
    }
    this.elapsed += dt;
    this.gustCooldown -= dt;
    if (this.elapsed * 1000 >= this.durationMs) {
      this.done = true;
      this.targets.forEach((t) => (t.dead = true));
      return;
    }
    const p = this.progress();
    const maxAlive = Math.round(3 + p * 3);
    this.spawnTimer -= dt;
    const alive = this.targets.filter((t) => !t.dead && t.kind !== 'storm').length;
    if (this.spawnTimer <= 0 && alive < maxAlive) {
      this.spawn();
      this.spawnTimer = 0.75 - p * 0.35;
    }
    for (const t of this.targets) {
      if (t.dead) continue;
      t.x += t.vx * dt;
      t.y += t.vy * dt + (t.kind === 'drone' ? Math.sin(this.elapsed * 3 + t.phase) * 30 * dt : 0);
      if (t.x < t.r || t.x > this.w - t.r) t.vx *= -1;
      if (t.y < this.top + t.r || t.y > this.h - t.r) t.vy *= -1;
      if (this.elapsed - t.born > t.life) t.dead = true;
    }
    this.targets = this.targets.filter((t) => !t.dead);
    this.tickFx(dt);
  }

  private tickFx(dt: number) {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const pu of this.popups) {
      pu.y -= 50 * dt;
      pu.life -= dt;
    }
    this.popups = this.popups.filter((pu) => pu.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
  }

  private burst(x: number, y: number, color: string, n: number) {
    const count = settings.reducedMotion ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 80 + Math.random() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.6, max: 0.6, color, size: 3 + Math.random() * 4 });
    }
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220);
  }

  /** Used by the kiosk attract loop: a friendly target for the demo "ghost player" to tap. */
  botPick(): { x: number; y: number } | null {
    const t = this.targets.find((tg) => tg.kind !== 'storm' && this.elapsed - tg.born > 0.35);
    if (!t) return null;
    return { x: t.x + (Math.random() - 0.5) * t.r * 0.5, y: t.y + (Math.random() - 0.5) * t.r * 0.5 };
  }

  pointer(x: number, y: number) {
    if (this.done) return;
    this.stats.shots++;
    // Prefer the target whose centre is closest (most forgiving for overlapping targets).
    let best: Target | null = null;
    let bestD = Infinity;
    for (const t of this.targets) {
      const d = Math.hypot(t.x - x, t.y - y);
      const reach = t.r * (this.w < 600 ? 1.1 : 1);
      if (d <= reach && d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (!best) {
      if (this.stats.streak >= 3) sfx.comboBreak();
      else sfx.miss();
      this.stats.streak = 0;
      this.popups.push({ x, y, text: 'miss', color: 'rgba(255,255,255,0.7)', life: 0.5 });
      this.onChange(this.stats, 'miss');
      return;
    }
    best.dead = true;
    const precision = 1 - Math.min(1, bestD / best.r);
    if (best.kind === 'storm') {
      const pts = hitPoints('storm', precision, 0);
      this.stats.score += pts;
      this.stats.streak = 0;
      this.stats.stormHits++;
      this.shake = settings.reducedMotion ? 0 : 12;
      this.burst(best.x, best.y, PALETTE.coral, 18);
      this.popups.push({ x: best.x, y: best.y, text: `${pts}`, color: PALETTE.coral, life: 0.9 });
      sfx.storm();
      this.onChange(this.stats, 'storm');
      return;
    }
    const pts = hitPoints(best.kind, precision, this.stats.streak);
    this.stats.score += pts;
    this.stats.hits++;
    this.stats.streak++;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, this.stats.streak);
    const perfect = precision > 0.8;
    const color = best.kind === 'gust' ? PALETTE.gold : best.kind === 'drone' ? PALETTE.sky : '#ffffff';
    this.burst(best.x, best.y, color, best.kind === 'gust' ? 30 : 14);
    this.popups.push({ x: best.x, y: best.y - best.r * 0.4, text: `+${pts}${perfect ? ' PERFECT' : ''}`, color: perfect ? PALETTE.mint : color, life: 0.8 });
    if (best.kind === 'gust') sfx.gust();
    else sfx.hit(this.stats.streak);
    this.onChange(this.stats, best.kind === 'gust' ? 'gust' : 'hit');
  }

  render(c: CanvasRenderingContext2D, t: number) {
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    const reduced = settings.reducedMotion;
    for (const tg of this.targets) {
      const age = this.elapsed - tg.born;
      const pop = reduced ? 1 : Math.min(1, age / 0.18);
      const ease = 1 - Math.pow(1 - pop, 3);
      const remaining = tg.life - age;
      const fade = remaining < 0.35 ? Math.max(0, remaining / 0.35) : 1;
      const r = tg.r * (0.6 + 0.4 * ease);
      c.globalAlpha = fade;
      if (tg.kind === 'drone') drawDrone(c, tg.x, tg.y, r, t + tg.phase, reduced);
      else {
        const img = tg.kind === 'puff' ? puffSprite() : tg.kind === 'storm' ? stormSprite() : gustSprite();
        const size = r * 2.2;
        if (tg.kind === 'gust' && !reduced) {
          c.save();
          c.translate(tg.x, tg.y);
          c.rotate(t * 4);
          c.drawImage(img, -size / 2, -size / 2, size, size);
          c.restore();
        } else c.drawImage(img, tg.x - size / 2, tg.y - size / 2 - (tg.kind === 'gust' ? 0 : r * 0.08), size, size);
      }
      // lifetime ring so players can read urgency
      c.strokeStyle = tg.kind === 'storm' ? 'rgba(255,107,122,0.6)' : 'rgba(255,255,255,0.45)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(tg.x, tg.y, r * 1.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, remaining / tg.life));
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const pt of this.particles) {
      c.globalAlpha = Math.max(0, pt.life / pt.max);
      c.fillStyle = pt.color;
      c.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.font = '800 22px "Outfit", system-ui, sans-serif';
    for (const pu of this.popups) {
      c.globalAlpha = Math.min(1, pu.life * 2);
      c.fillStyle = 'rgba(13,16,51,0.6)';
      c.fillText(pu.text, pu.x + 2, pu.y + 2);
      c.fillStyle = pu.color;
      c.fillText(pu.text, pu.x, pu.y);
    }
    c.globalAlpha = 1;
    c.restore();
  }
}
