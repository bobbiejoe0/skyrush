// Lightweight name filter for a public big screen. It is intentionally strict:
// a false positive costs a player 3 seconds to pick another name, while a false
// negative ends up on a 4 metre screen at a family-friendly event.

const LEET: Record<string, string> = {
  '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a',
  '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g', '6': 'g',
};

// Stems that are blocked anywhere inside the normalised name.
const SUBSTRING_STEMS = [
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'btch', 'cunt', 'dick', 'cock', 'pussy',
  'nigg', 'niga', 'fag', 'slut', 'whore', 'wank', 'twat', 'bastard',
  'retard', 'rape', 'porn', 'penis', 'vagina', 'boob', 'tits', 'jizz', 'cum',
  'dildo', 'anal', 'nazi', 'hitler', 'kkk', 'kys', 'killyourself', 'motherf', 'asshole',
  'arse', 'bollock', 'tranny', 'spic', 'chink', 'kike', 'paki', 'coon', 'gook', 'wetback',
  'sex', 'horny', 'milf', 'nude', 'naked', 'stfu', 'gtfo', 'wtf', 'pedo', 'molest',
];

// Short words that are only blocked as a whole token (to avoid blocking "class", "Essex", ...).
const TOKEN_WORDS = ['ass', 'fu', 'hoe', 'ho', 'tit', 'fap', 'jap', 'suck', 'sucks', 'loser'];

// Ordinary words that happen to contain a blocked stem.
const ALLOW = [
  'scunthorpe', 'cocktail', 'peacock', 'hancock', 'analyst', 'analog', 'canal', 'cumulus', 'cucumber',
  'document', 'circumstance', 'therapist', 'grape', 'drape', 'scrape', 'sussex', 'essex', 'middlesex',
  'dickens', 'shiitake', 'spice', 'spicy', 'arsenal', 'sextant', 'sextet', 'scumble', 'accumulate',
];

export function normalise(raw: string): string {
  let s = raw.toLowerCase();
  s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
  s = s
    .split('')
    .map((c) => LEET[c] ?? c)
    .join('');
  return s;
}

function squash(s: string): string {
  // letters only, collapse runs of the same letter ("fuuuck" -> "fuck")
  return s.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
}

export function isProfane(raw: string): boolean {
  const norm = normalise(raw);
  let letters = norm.replace(/[^a-z]/g, '');
  for (const ok of ALLOW) letters = letters.split(ok).join('');
  const squashed = squash(letters);
  for (const stem of SUBSTRING_STEMS) {
    if (letters.includes(stem)) return true;
    // Catch stretched spellings ("fuuuck"), but only when the squashed stem is still distinctive
    // (squashing "kkk" -> "k" or "boob" -> "bob" would block innocent names).
    const sq = squash(stem);
    if (sq.length >= 4 && squashed.includes(sq)) return true;
  }
  const tokens = norm.split(/[^a-z]+/).filter(Boolean);
  for (const t of tokens) {
    if (TOKEN_WORDS.includes(t) || TOKEN_WORDS.includes(squash(t))) return true;
  }
  return false;
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string };

export const NAME_MIN = 2;
export const NAME_MAX = 14;

export function checkName(raw: unknown): NameCheck {
  if (typeof raw !== 'string') return { ok: false, reason: 'Enter a name' };
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length < NAME_MIN) return { ok: false, reason: `At least ${NAME_MIN} characters` };
  if (name.length > NAME_MAX) return { ok: false, reason: `At most ${NAME_MAX} characters` };
  if (!/^[A-Za-z0-9 ._-]+$/.test(name)) return { ok: false, reason: 'Letters, numbers, space . _ - only' };
  if (!/[A-Za-z]/.test(name)) return { ok: false, reason: 'Include at least one letter' };
  if (isProfane(name)) return { ok: false, reason: 'Pick a booth-friendly name' };
  return { ok: true, name };
}
