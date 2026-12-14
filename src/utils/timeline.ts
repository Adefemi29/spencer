import type {
  ActiveFrameState,
  AspectRatioPreset,
  MotionPreset,
  MotionTransform,
  SceneItem,
  TimedCaption,
  TimelineSegment,
  TransitionType,
} from "../types/studio";

export const DEFAULT_TRANSITION_DURATION = 0.65;
export const MIN_SCENE_DURATION = 0.5;
export const MAX_SCENE_DURATION = 30;

export function getResolutionForAspectRatio(ratio: AspectRatioPreset): {
  width: number;
  height: number;
} {
  switch (ratio) {
    case "9:16":
      return { width: 720, height: 1280 };
    case "1:1":
      return { width: 1080, height: 1080 };
    case "16:9":
    default:
      return { width: 1280, height: 720 };
  }
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "00:00.0";
  }
  const totalTenths = Math.round(seconds * 10);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const secs = totalSeconds % 60;
  const mins = Math.floor(totalSeconds / 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateScriptDurationSeconds(script: string): number {
  const words = countWords(script);
  if (words === 0) return 0;
  // ~147 words per minute (2.45 words/sec) natural narration pace
  return Math.max(1.5, Math.round((words / 2.45) * 10) / 10);
}

export function calculateTimelineLayout(scenes: SceneItem[]): {
  segments: TimelineSegment[];
  totalDuration: number;
} {
  const segments: TimelineSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const safeDuration = Math.max(
      MIN_SCENE_DURATION,
      Number.isFinite(scene.duration) ? scene.duration : 4
    );
    const startTime = cursor;
    const endTime = cursor + safeDuration;
    segments.push({
      scene,
      index: i,
      startTime,
      endTime,
    });
    cursor = endTime;
  }

  return {
    segments,
    totalDuration: Math.round(cursor * 1000) / 1000,
  };
}

export function syncScenesToAudioDuration(
  scenes: SceneItem[],
  audioDuration: number,
  mode: "proportional" | "even" = "even"
): SceneItem[] {
  if (scenes.length === 0 || !Number.isFinite(audioDuration) || audioDuration <= 0) {
    return scenes;
  }

  const target = Math.max(scenes.length * MIN_SCENE_DURATION, audioDuration);
  const rawDurations: number[] = [];

  if (mode === "proportional") {
    const currentTotal = scenes.reduce(
      (sum, s) => sum + Math.max(MIN_SCENE_DURATION, s.duration),
      0
    );
    if (currentTotal > 0) {
      for (const s of scenes) {
        const share = Math.max(MIN_SCENE_DURATION, s.duration) / currentTotal;
        rawDurations.push(Math.max(MIN_SCENE_DURATION, target * share));
      }
    }
  }

  if (rawDurations.length === 0) {
    const each = target / scenes.length;
    for (let i = 0; i < scenes.length; i++) {
      rawDurations.push(each);
    }
  }

  // Round to 2 decimal places while preserving exact total on final scene
  const rounded = rawDurations.map((d) => Math.max(MIN_SCENE_DURATION, Math.round(d * 100) / 100));
  const sumBeforeLast = rounded.slice(0, -1).reduce((a, b) => a + b, 0);
  const lastDuration = Math.max(
    MIN_SCENE_DURATION,
    Math.round((target - sumBeforeLast) * 100) / 100
  );
  rounded[rounded.length - 1] = lastDuration;

  return scenes.map((scene, idx) => ({
    ...scene,
    duration: rounded[idx],
  }));
}

export function buildTimedCaptions(
  script: string,
  totalDuration: number
): TimedCaption[] {
  const cleaned = script.replace(/\s+/g, " ").trim();
  if (!cleaned || !Number.isFinite(totalDuration) || totalDuration <= 0) {
    return [];
  }

  // Split into natural sentence/clause segments first
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  const maxWordsPerCaption = 11;

  for (const sentence of rawSentences) {
    const words = sentence.split(" ");
    if (words.length <= maxWordsPerCaption) {
      chunks.push(sentence);
    } else {
      // Split long sentences evenly across balanced chunks
      const numChunks = Math.ceil(words.length / maxWordsPerCaption);
      const baseSize = Math.ceil(words.length / numChunks);
      for (let i = 0; i < words.length; i += baseSize) {
        chunks.push(words.slice(i, i + baseSize).join(" "));
      }
    }
  }

  const weights = chunks.map((chunk) => Math.max(3, chunk.length));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = 0;
  return chunks.map((text, idx) => {
    const startTime = cursor;
    const portion = (weights[idx] / totalWeight) * totalDuration;
    const endTime = idx === chunks.length - 1 ? totalDuration : cursor + portion;
    cursor = endTime;
    return {
      id: `cap-${idx}`,
      text,
      startTime: Math.round(startTime * 1000) / 1000,
      endTime: Math.round(endTime * 1000) / 1000,
    };
  });
}

export function getActiveCaption(
  captions: TimedCaption[],
  currentTime: number
): string | null {
  if (captions.length === 0) return null;
  for (let i = 0; i < captions.length; i++) {
    const cap = captions[i];
    const isLast = i === captions.length - 1;
    if (
      currentTime >= cap.startTime &&
      (currentTime < cap.endTime || (isLast && currentTime <= cap.endTime))
    ) {
      return cap.text;
    }
  }
  return null;
}

function easeInOutSine(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * clamped) - 1) / 2;
}

export function getMotionTransform(
  motion: MotionPreset,
  progress: number
): MotionTransform {
  const t = easeInOutSine(progress);
  switch (motion) {
    case "zoom-in":
      return {
        scale: 1 + 0.1 * t,
        offsetX: 0,
        offsetY: 0,
      };
    case "zoom-out":
      return {
        scale: 1.1 - 0.1 * t,
        offsetX: 0,
        offsetY: 0,
      };
    case "pan-left":
      return {
        scale: 1.1,
        offsetX: 0.035 - 0.07 * t,
        offsetY: 0,
      };
    case "pan-right":
      return {
        scale: 1.1,
        offsetX: -0.035 + 0.07 * t,
        offsetY: 0,
      };
    case "static":
    default:
      return {
        scale: 1,
        offsetX: 0,
        offsetY: 0,
      };
  }
}

export function getActiveFrameState(
  scenes: SceneItem[],
  currentTime: number,
  transitionType: TransitionType,
  transitionDuration: number = DEFAULT_TRANSITION_DURATION
): ActiveFrameState | null {
  if (scenes.length === 0) return null;

  const { segments, totalDuration } = calculateTimelineLayout(scenes);
  const clampedTime = Math.max(0, Math.min(currentTime, totalDuration));

  let activeSeg = segments[segments.length - 1];
  for (let i = 0; i < segments.length; i++) {
    if (clampedTime < segments[i].endTime || i === segments.length - 1) {
      activeSeg = segments[i];
      break;
    }
  }

  const segDuration = Math.max(MIN_SCENE_DURATION, activeSeg.endTime - activeSeg.startTime);
  const currentProgress = Math.max(
    0,
    Math.min(1, (clampedTime - activeSeg.startTime) / segDuration)
  );
  const currentTransform = getMotionTransform(activeSeg.scene.motion, currentProgress);

  let incomingIndex: number | null = null;
  let incomingScene: SceneItem | null = null;
  let incomingProgress = 0;
  let incomingTransform: MotionTransform | null = null;
  let transitionAlpha = 0;
  let fadeBlackAlpha = 0;

  if (transitionType !== "cut" && transitionDuration > 0) {
    const nextSeg = segments[activeSeg.index + 1] ?? null;
    const prevSeg = segments[activeSeg.index - 1] ?? null;

    if (transitionType === "crossfade" && nextSeg) {
      const effectiveTransition = Math.min(
        transitionDuration,
        segDuration * 0.45,
        (nextSeg.endTime - nextSeg.startTime) * 0.45
      );
      const timeRemaining = activeSeg.endTime - clampedTime;
      if (effectiveTransition > 0 && timeRemaining <= effectiveTransition) {
        const blend = 1 - timeRemaining / effectiveTransition;
        transitionAlpha = easeInOutSine(blend);
        incomingIndex = nextSeg.index;
        incomingScene = nextSeg.scene;
        incomingProgress = Math.max(
          0,
          Math.min(0.15, (blend * effectiveTransition) / Math.max(MIN_SCENE_DURATION, nextSeg.scene.duration))
        );
        incomingTransform = getMotionTransform(nextSeg.scene.motion, incomingProgress);
      }
    } else if (transitionType === "fade-black") {
      const half = Math.min(transitionDuration * 0.5, segDuration * 0.35);
      const timeFromStart = clampedTime - activeSeg.startTime;
      const timeToEnd = activeSeg.endTime - clampedTime;

      if (prevSeg && timeFromStart < half) {
        fadeBlackAlpha = 1 - easeInOutSine(timeFromStart / half);
      } else if (nextSeg && timeToEnd < half) {
        fadeBlackAlpha = 1 - easeInOutSine(timeToEnd / half);
      }
    }
  }

  return {
    currentIndex: activeSeg.index,
    currentScene: activeSeg.scene,
    currentProgress,
    currentTransform,
    incomingIndex,
    incomingScene,
    incomingProgress,
    incomingTransform,
    transitionAlpha,
    fadeBlackAlpha,
  };
}

export function reorderScenes(
  scenes: SceneItem[],
  fromIndex: number,
  toIndex: number
): SceneItem[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex >= scenes.length ||
    fromIndex === toIndex
  ) {
    return scenes;
  }
  const copy = [...scenes];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}
