import './styles.css';
import { settings } from './settings';
import { Stage } from './stage';
import type { GameContext } from './ui/game';
import { homeScreen } from './ui/home';
import { kioskScreen } from './ui/kiosk';
import { hostScreen, operatorScreen } from './ui/operator';

// One URL, four modes:
//   /                 -> phone / desktop player (default event LIVE)
//   /?e=CODE          -> player for a hosted event
//   /?e=CODE&kiosk    -> big-screen booth mode
//   /?e=CODE&op       -> booth operator console
//   /?host            -> create a new event
const params = new URLSearchParams(location.search);
const code = (params.get('e') ?? 'LIVE').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'LIVE';
const playUrl = code === 'LIVE' ? `${location.origin}/` : `${location.origin}/?e=${code}`;

document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);

const app = document.getElementById('app')!;
const ui = document.getElementById('ui')!;
const stage = new Stage(app);
stage.start();

const ctx: GameContext = { stage, ui, code, eventName: 'Sky Rush', kiosk: params.has('kiosk'), playUrl };

if (params.has('host')) hostScreen(ctx);
else if (params.has('op')) operatorScreen(ctx);
else if (params.has('kiosk')) kioskScreen(ctx);
else void homeScreen(ctx);

// Expose a tiny debug hook for automated tests and booth troubleshooting (frame rate readout).
(window as unknown as { skyrush: unknown }).skyrush = { stage, get fps() { return Math.round(stage.fps); } };
