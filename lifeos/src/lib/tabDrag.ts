import { createStore } from 'zustand/vanilla';

interface TabDrag {
  /** The page that is coming, or null when nothing is moving. */
  to: string | null;
  /** 0 to 1, how much of it is on screen. */
  progress: number;
  /** The finger is still down, so the highlight follows it without easing. */
  held: boolean;
}

const still: TabDrag = { to: null, progress: 0, held: false };

/** How far a page is swiped, so the highlight in the bottom bar can move with it. */
export const tabDrag = createStore<TabDrag>(() => still);

export const endTabDrag = () => tabDrag.setState(still);
