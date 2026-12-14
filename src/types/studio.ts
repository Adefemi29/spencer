export type MotionPreset =
  | "zoom-in"
  | "zoom-out"
  | "pan-left"
  | "pan-right"
  | "static";

export type TransitionType = "crossfade" | "cut" | "fade-black";

export type AspectRatioPreset = "16:9" | "9:16" | "1:1";

export type VoiceName = "Kore" | "Charon" | "Puck" | "Fenrir" | "Zephyr";

export interface SceneItem {
  id: string;
  name: string;
  src: string;
  duration: number;
  motion: MotionPreset;
  captionOverride?: string;
}

export interface TimelineSegment {
  scene: SceneItem;
  index: number;
  startTime: number;
  endTime: number;
}

export interface TimedCaption {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

export interface MotionTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface ActiveFrameState {
  currentIndex: number;
  currentScene: SceneItem;
  currentProgress: number;
  currentTransform: MotionTransform;
  incomingIndex: number | null;
  incomingScene: SceneItem | null;
  incomingProgress: number;
  incomingTransform: MotionTransform | null;
  transitionAlpha: number;
  fadeBlackAlpha: number;
}

export interface VoiceoverTrack {
  audioUrl: string;
  audioBase64: string;
  mimeType: string;
  duration: number;
  voiceName: VoiceName;
  style: string;
  peaks: number[];
  scriptSnapshot: string;
}

export interface ExportedVideo {
  url: string;
  blob: Blob;
  mimeType: string;
  extension: string;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  createdAt: number;
}
