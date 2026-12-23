// ============================================
// LifeOS — The one message shown at the bottom of the screen
// ============================================

import { create } from 'zustand';
import type { UndoToastState } from '../components/ui/BotanicalPrimitives';

interface ToastState {
  toast: UndoToastState | null;
  show: (toast: UndoToastState) => void;
  dismiss: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toast: null,
  show: (toast) => set({ toast }),
  dismiss: () => set({ toast: null }),
}));
