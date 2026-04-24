import type { AuraMusicPayload } from "./auramindApi";

export const AURA_MUSIC_PLAY_EVENT = "auramind:music-play";
export const AURA_MUSIC_STOP_EVENT = "auramind:music-stop";

export const dispatchAuraMusicPlay = (payload: AuraMusicPayload) => {
  window.dispatchEvent(
    new CustomEvent<AuraMusicPayload>(AURA_MUSIC_PLAY_EVENT, {
      detail: payload,
    }),
  );
};

export const dispatchAuraMusicStop = () => {
  window.dispatchEvent(new CustomEvent(AURA_MUSIC_STOP_EVENT));
};
