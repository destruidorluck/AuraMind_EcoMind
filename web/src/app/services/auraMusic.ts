export const AURA_MUSIC_PLAY_EVENT = "auramind:music-play";
export const AURA_MUSIC_STOP_EVENT = "auramind:music-stop";
export const AURA_MUSIC_CONTROL_EVENT = "auramind:music-control";

export type AuraMusicAction = "play" | "stop" | "next" | "previous";
export type AuraMusicControlAction = "next" | "previous";

export type AuraMusicPayload = {
  action: AuraMusicAction;
  source: string;
  autoplay: boolean;
  radioMode: boolean;
  videoId: string;
  audioUrl: string;
  youtubeUrl: string;
  spotifyUrl: string;
  title: string;
  artist: string;
  thumbnailUrl: string;
  searchQuery: string;
};

export type AuraMusicClientContext = {
  active: boolean;
  is_playing: boolean;
  has_previous: boolean;
  video_id: string;
  audio_url: string;
  title: string;
  artist: string;
  search_query: string;
};

export type AuraMusicState = {
  active: boolean;
  isPlaying: boolean;
  hasPrevious: boolean;
  track: AuraMusicPayload | null;
};

let currentMusicState: AuraMusicState = {
  active: false,
  isPlaying: false,
  hasPrevious: false,
  track: null,
};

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

export const dispatchAuraMusicControl = (action: AuraMusicControlAction) => {
  window.dispatchEvent(
    new CustomEvent<{ action: AuraMusicControlAction }>(AURA_MUSIC_CONTROL_EVENT, {
      detail: { action },
    }),
  );
};

export const publishAuraMusicState = (state: AuraMusicState) => {
  currentMusicState = state;
};

export const readAuraMusicClientContext = (): AuraMusicClientContext | null => {
  const track = currentMusicState.track;
  if (!currentMusicState.active && !track) return null;

  return {
    active: currentMusicState.active,
    is_playing: currentMusicState.isPlaying,
    has_previous: currentMusicState.hasPrevious,
    video_id: track?.videoId || "",
    audio_url: track?.audioUrl || "",
    title: track?.title || "",
    artist: track?.artist || "",
    search_query: track?.searchQuery || "",
  };
};
