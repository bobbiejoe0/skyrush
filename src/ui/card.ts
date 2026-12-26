import { LOGO_SVG, PALETTE, puffSprite } from '../art';
import { fmt, toast } from './dom';

export interface CardData {
  name: string;
  score: number;
  rank?: number;
  players?: number;
  accuracy: number;
  bestCombo: number;
  correct: number;
  eventName: string;
  champion: boolean;
  url: string;
}

let logoImg: HTMLImageElement | null = null;
function logo(): Promise<HTMLImageElement> {
  if (logoImg?.complete) return Promise.resolve(logoImg);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(img);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`;
    logoImg = img;
  });
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Renders a 1080x1350 share card (portrait, social-friendly) entirely in canvas. */
export async function renderCard(d: CardData): Promise<HTMLCanvasElement> {
  const W = 1080;
  const H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d1033');
  g.addColorStop(0.55, '#3b2f86');
  g.addColorStop(1, '#ff8f7a');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const sun = c.createRadialGradient(W * 0.75, H, 0, W * 0.75, H, H * 0.6);
  sun.addColorStop(0, 'rgba(255,201,77,0.6)');
  sun.addColorStop(1, 'rgba(255,201,77,0)');
  c.fillStyle = sun;
  c.fillRect(0, 0, W, H);
  // decorative clouds
  const puff = puffSprite();
  c.globalAlpha = 0.18;
  for (const [x, y, s] of [[-70, 1120, 320], [790, 1110, 360], [860, 250, 220], [-100, 430, 260]] as const) c.drawImage(puff, x, y, s, s);
  c.globalAlpha = 1;

  const img = await logo();
  c.drawImage(img, 90, 90, 130, 130);
  c.fillStyle = '#ffffff';
  c.font = '900 68px Outfit, system-ui, sans-serif';
  c.textBaseline = 'middle';
  c.fillText('SKY RUSH', 245, 140);
  c.font = '600 30px Outfit, system-ui, sans-serif';
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.fillText(d.eventName.slice(0, 40), 248, 196);

  c.textAlign = 'center';
  c.fillStyle = d.champion ? PALETTE.gold : PALETTE.sky;
  c.font = '800 46px Outfit, system-ui, sans-serif';
  c.fillText(d.champion ? 'EVENT CHAMPION' : d.rank ? `RANKED #${d.rank}${d.players ? ` OF ${d.players}` : ''}` : 'MY SKY RUSH RUN', W / 2, 380);

  c.fillStyle = '#ffffff';
  let size = 130;
  c.font = `900 ${size}px Outfit, system-ui, sans-serif`;
  while (c.measureText(d.name).width > W - 160 && size > 60) {
    size -= 6;
    c.font = `900 ${size}px Outfit, system-ui, sans-serif`;
  }
  c.fillText(d.name, W / 2, 520);

  roundRect(c, 140, 610, W - 280, 250, 40);
  c.fillStyle = 'rgba(13,16,51,0.55)';
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = PALETTE.gold;
  c.font = '900 150px Outfit, system-ui, sans-serif';
  c.fillText(fmt(d.score), W / 2, 720);
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.font = '700 30px Outfit, system-ui, sans-serif';
  c.fillText('POINTS IN 60 SECONDS', W / 2, 815);

  const stats: [string, string][] = [
    [`${Math.round(d.accuracy * 100)}%`, 'ACCURACY'],
    [`${d.bestCombo}`, 'BEST STREAK'],
    [`${d.correct}`, 'TRIVIA RIGHT'],
  ];
  stats.forEach(([v, l], i) => {
    const x = 240 + i * 300;
    c.fillStyle = '#ffffff';
    c.font = '900 72px Outfit, system-ui, sans-serif';
    c.fillText(v, x, 980);
    c.fillStyle = 'rgba(255,255,255,0.65)';
    c.font = '700 24px Outfit, system-ui, sans-serif';
    c.fillText(l, x, 1040);
  });

  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.font = '600 30px Outfit, system-ui, sans-serif';
  c.fillText(`Beat me at ${d.url.replace(/^https?:\/\//, '')}`, W / 2, 1230);
  return cv;
}

export async function shareCard(d: CardData) {
  const cv = await renderCard(d);
  const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'));
  if (!blob) return toast('Could not create the card', 'error');
  const file = new File([blob], `skyrush-${d.name.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'card'}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Sky Rush', text: `I scored ${fmt(d.score)} in Sky Rush!` });
      return;
    } catch {
      /* cancelled: fall through to download */
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Card saved to downloads', 'success');
}
