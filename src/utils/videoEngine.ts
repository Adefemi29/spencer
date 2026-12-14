import type {
  ActiveFrameState,
  AspectRatioPreset,
  ExportedVideo,
  MotionTransform,
  SceneItem,
  TimedCaption,
  TransitionType,
  VoiceoverTrack,
} from "../types/studio";
import {
  calculateTimelineLayout,
  DEFAULT_TRANSITION_DURATION,
  getActiveCaption,
  getActiveFrameState,
  getResolutionForAspectRatio,
} from "./timeline";
import { base64ToUint8Array } from "./audioUtils";

const imageCache = new Map<string, HTMLImageElement>();

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error(`Could not load image: ${src}`));
    };
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number,
  transform: MotionTransform,
  alpha: number
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (imgW === 0 || imgH === 0) return;

  const canvasAspect = canvasWidth / canvasHeight;
  const imgAspect = imgW / imgH;

  let baseDrawW = canvasWidth;
  let baseDrawH = canvasHeight;

  if (imgAspect > canvasAspect) {
    baseDrawH = canvasHeight;
    baseDrawW = canvasHeight * imgAspect;
  } else {
    baseDrawW = canvasWidth;
    baseDrawH = canvasWidth / imgAspect;
  }

  const drawW = baseDrawW * transform.scale;
  const drawH = baseDrawH * transform.scale;

  const maxShiftX = Math.max(0, (drawW - canvasWidth) / 2);
  const maxShiftY = Math.max(0, (drawH - canvasHeight) / 2);
  const shiftX = Math.max(-maxShiftX, Math.min(maxShiftX, transform.offsetX * canvasWidth));
  const shiftY = Math.max(-maxShiftY, Math.min(maxShiftY, transform.offsetY * canvasHeight));

  const dx = (canvasWidth - drawW) / 2 + shiftX;
  const dy = (canvasHeight - drawH) / 2 + shiftY;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  captionText: string
) {
  const fontSize = Math.round(Math.min(canvasWidth, canvasHeight) * 0.042);
  const lineHeight = Math.round(fontSize * 1.38);
  const horizontalPad = Math.round(canvasWidth * 0.08);
  const maxTextWidth = canvasWidth - horizontalPad * 2;

  ctx.save();
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapLines(ctx, captionText, maxTextWidth).slice(0, 3);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  // Measured bottom contrast scrim for >= 4.5:1 legibility across all bright/dark imagery
  const scrimHeight = Math.max(canvasHeight * 0.28, lines.length * lineHeight + fontSize * 2.8);
  const gradient = ctx.createLinearGradient(0, canvasHeight - scrimHeight, 0, canvasHeight);
  gradient.addColorStop(0, "rgba(11, 12, 14, 0)");
  gradient.addColorStop(0.45, "rgba(11, 12, 14, 0.56)");
  gradient.addColorStop(1, "rgba(11, 12, 14, 0.86)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, canvasHeight - scrimHeight, canvasWidth, scrimHeight);

  const bottomMargin = Math.round(canvasHeight * 0.068);
  const startY = canvasHeight - bottomMargin - ((lines.length - 1) * lineHeight) / 2;

  ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#F8FAFC";

  lines.forEach((line, idx) => {
    ctx.fillText(line, canvasWidth / 2, startY + idx * lineHeight);
  });

  ctx.restore();
}

export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frameState: ActiveFrameState | null,
  imagesMap: Map<string, HTMLImageElement>,
  captionText: string | null
) {
  ctx.fillStyle = "#08090B";
  ctx.fillRect(0, 0, width, height);

  if (!frameState) return;

  const currentImg = imagesMap.get(frameState.currentScene.src);
  if (currentImg) {
    drawCoverImage(ctx, currentImg, width, height, frameState.currentTransform, 1);
  }

  if (
    frameState.incomingScene &&
    frameState.incomingTransform &&
    frameState.transitionAlpha > 0
  ) {
    const incomingImg = imagesMap.get(frameState.incomingScene.src);
    if (incomingImg) {
      drawCoverImage(
        ctx,
        incomingImg,
        width,
        height,
        frameState.incomingTransform,
        frameState.transitionAlpha
      );
    }
  }

  if (frameState.fadeBlackAlpha > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(8, 9, 11, ${Math.max(0, Math.min(1, frameState.fadeBlackAlpha))})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  const activeCaption =
    frameState.currentScene.captionOverride?.trim() || captionText;
  if (activeCaption) {
    drawCaptionOverlay(ctx, width, height, activeCaption);
  }
}

export function pickSupportedVideoMimeType(): {
  mimeType: string;
  extension: string;
} {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];

  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", extension: "webm" };
  }

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { mimeType: "", extension: "webm" };
}

export interface ExportVideoOptions {
  scenes: SceneItem[];
  aspectRatio: AspectRatioPreset;
  transitionType: TransitionType;
  captionsEnabled: boolean;
  captions: TimedCaption[];
  voiceover: VoiceoverTrack | null;
  onProgress: (progress: number, elapsedSeconds: number) => void;
  signal?: AbortSignal;
}

export async function exportVideoWithAudio(
  options: ExportVideoOptions
): Promise<ExportedVideo> {
  const {
    scenes,
    aspectRatio,
    transitionType,
    captionsEnabled,
    captions,
    voiceover,
    onProgress,
    signal,
  } = options;

  if (scenes.length === 0) {
    throw new Error("Add at least one image before exporting a video.");
  }

  if (typeof MediaRecorder === "undefined") {
    throw new Error(
      "Your browser does not support video recording (MediaRecorder API)."
    );
  }

  const { width, height } = getResolutionForAspectRatio(aspectRatio);
  const { totalDuration } = calculateTimelineLayout(scenes);

  // Preload all scene images before starting real-time capture
  const imagesMap = new Map<string, HTMLImageElement>();
  await Promise.all(
    scenes.map(async (scene) => {
      const img = await loadImageElement(scene.src);
      imagesMap.set(scene.src, img);
    })
  );

  if (signal?.aborted) {
    throw new Error("Export cancelled.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context for video export.");
  }

  // Paint frame 0 before capture starts
  const initialState = getActiveFrameState(
    scenes,
    0,
    transitionType,
    DEFAULT_TRANSITION_DURATION
  );
  drawVideoFrame(
    ctx,
    width,
    height,
    initialState,
    imagesMap,
    captionsEnabled ? getActiveCaption(captions, 0) : null
  );

  const fps = 30;
  const canvasStream = canvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let hasAudio = false;

  if (voiceover) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;

    if (AudioCtx) {
      audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      const bytes = base64ToUint8Array(voiceover.audioBase64);
      const bufferCopy = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer;
      const decodedAudio = await audioCtx.decodeAudioData(bufferCopy);
      const audioDest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decodedAudio;
      audioSource.connect(audioDest);
      tracks.push(...audioDest.stream.getAudioTracks());
      hasAudio = true;
    }
  }

  const combinedStream = new MediaStream(tracks);
  const { mimeType, extension } = pickSupportedVideoMimeType();

  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: 5_000_000,
    audioBitsPerSecond: 128_000,
  };
  if (mimeType) {
    recorderOptions.mimeType = mimeType;
  }

  const recorder = new MediaRecorder(combinedStream, recorderOptions);
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  return new Promise<ExportedVideo>((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (audioSource) {
        try {
          audioSource.stop();
        } catch {
          // ignore if already stopped
        }
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      combinedStream.getTracks().forEach((track) => track.stop());
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      cleanup();
      reject(new Error("Export cancelled."));
    };

    signal?.addEventListener("abort", handleAbort, { once: true });

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Video encoding failed while recording frames."));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const finalMime = recorder.mimeType || mimeType || "video/webm";
      const blob = new Blob(chunks, { type: finalMime });
      const url = URL.createObjectURL(blob);
      onProgress(1, totalDuration);
      resolve({
        url,
        blob,
        mimeType: finalMime,
        extension: finalMime.includes("mp4") ? "mp4" : extension,
        duration: totalDuration,
        width,
        height,
        hasAudio,
        createdAt: Date.now(),
      });
    };

    recorder.start(250);
    const startWallTime = performance.now();
    if (audioSource && audioCtx) {
      audioSource.start(audioCtx.currentTime);
    }

    const renderTick = () => {
      if (settled || signal?.aborted) return;

      const elapsed = (performance.now() - startWallTime) / 1000;
      const clampedElapsed = Math.min(elapsed, totalDuration);

      const frameState = getActiveFrameState(
        scenes,
        clampedElapsed,
        transitionType,
        DEFAULT_TRANSITION_DURATION
      );
      const caption = captionsEnabled
        ? getActiveCaption(captions, clampedElapsed)
        : null;

      drawVideoFrame(ctx, width, height, frameState, imagesMap, caption);
      onProgress(Math.min(0.99, clampedElapsed / Math.max(0.1, totalDuration)), clampedElapsed);

      if (elapsed >= totalDuration) {
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(renderTick);
    };

    rafId = requestAnimationFrame(renderTick);
  });
}
