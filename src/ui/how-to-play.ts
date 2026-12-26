const HOW_TO_PLAY_SEEN_KEY = 'skyrush.how-to-play.seen.v1';

export function shouldShowHowToPlay(storage: () => Pick<Storage, 'getItem' | 'setItem'>): boolean {
  try {
    const store = storage();
    if (store.getItem(HOW_TO_PLAY_SEEN_KEY) !== null) return false;
    store.setItem(HOW_TO_PLAY_SEEN_KEY, 'true');
    return true;
  } catch {
    return true;
  }
}