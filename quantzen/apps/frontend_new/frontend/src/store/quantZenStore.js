// src/store/quantZenStore.js
//
// Stage 4 — QuantZen Master Toggle Store
//
// Shape preserved from Stage 1:
//   isProtected   : boolean  — drives red/green pill on every CryptoLayerCard
//   bottomCaption : string   — dynamic copy in the CryptoInventoryPanel footer
//
// New in Stage 4:
//   isQuantZenOn         : boolean  — master toggle state (same as isProtected, aliased)
//   showDisableConfirm   : boolean  — ON→OFF confirmation modal flag
//   toggleQuantZen()     : () => void  — flips ON directly; OFF shows confirmation modal
//   confirmDisable()     : () => void  — confirms the OFF transition
//   cancelDisable()      : () => void  — cancels, keeps ON

import { create } from 'zustand';

const CAPTION_OFF =
  'This handshake is being recorded by adversaries today. Stored. Indexed. Waiting for a quantum computer.';
const CAPTION_ON =
  'Adversary recordings remain useless. Even quantum-enabled adversaries cannot reverse lattice-based key encapsulation.';

const useQuantZenState = create((set, get) => ({
  isProtected: true,
  isQuantZenOn: true,
  showDisableConfirm: true,
  bottomCaption: CAPTION_OFF,

  toggleQuantZen: () => {
    const { isQuantZenOn } = get();
    if (!isQuantZenOn) {
      // OFF → ON: flip immediately, no modal
      set({
        isQuantZenOn: true,
        isProtected: true,
        bottomCaption: CAPTION_ON,
        showDisableConfirm: false,
      });
    } else {
      // ON → OFF: show confirmation modal first (CISO demo guard)
      set({ showDisableConfirm: true });
    }
  },

  confirmDisable: () => {
    set({
      isQuantZenOn: false,
      isProtected: false,
      bottomCaption: CAPTION_OFF,
      showDisableConfirm: false,
    });
  },

  cancelDisable: () => {
    set({ showDisableConfirm: false });
  },
}));

export default useQuantZenState;