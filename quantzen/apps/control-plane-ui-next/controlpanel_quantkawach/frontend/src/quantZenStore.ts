// src/quantZenStore.ts
//
// Stage 4 — QuantZen Master Toggle Store (Control Panel)
//
// This store is the single source of truth for QuantZen ON/OFF state in the
// Control Panel. DashboardLayout reads isQuantZenOn to show the topbar pill.
// AttackDemosPage ShorsTab reads isQuantZenOn to control Part B behavior.
//
// Spec §3.3: state propagation must be <200ms across all components.
// Since both UIs are separate React apps, the FakeBank has its own mirror
// store (frontend_new/frontend/src/store/quantZenStore.js). In a real
// deployment, both would connect to the Toggle State Service via WebSocket.

import { create } from 'zustand';

interface QuantZenState {
  isQuantZenOn: boolean;
  showDisableConfirm: boolean;
  toggleQuantZen: () => void;
  confirmDisable: () => void;
  cancelDisable: () => void;
}

export const useQuantZenStore = create<QuantZenState>((set, get) => ({
  isQuantZenOn: false,
  showDisableConfirm: false,

  toggleQuantZen: () => {
    const { isQuantZenOn } = get();
    if (!isQuantZenOn) {
      // OFF → ON: immediate, no modal
      set({ isQuantZenOn: true, showDisableConfirm: false });
    } else {
      // ON → OFF: show confirmation modal (CISO demo guard)
      set({ showDisableConfirm: true });
    }
  },

  confirmDisable: () => {
    set({ isQuantZenOn: false, showDisableConfirm: false });
  },

  cancelDisable: () => {
    set({ showDisableConfirm: false });
  },
}));