import { useEffect, useRef } from "react";
import {
  Captions,
  ImagePlus,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  AspectRatioPreset,
  SceneItem,
  TimedCaption,
  TransitionType,
} from "../types/studio";
import {
  DEFAULT_TRANSITION_DURATION,
  formatTimecode,
  getActiveCaption,
  getActiveFrameState,
  getResolutionForAspectRatio,
} from "../utils/timeline";
import { drawVideoFrame } from "../utils/videoEngine";

interface VideoMonitorProps {
  scenes: SceneItem[];
  imagesMap: Map<string, HTMLImageElement>;
  imageLoadVersion: number;
  currentTime: number;
  totalDuration: number;
  isPlaying: boolean;
  aspectRatio: AspectRatioPreset;
  transitionType: TransitionType;
  captionsEnabled: boolean;
  captions: TimedCaption[];
  hasVoiceover: boolean;
  isMuted: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onAspectRatioChange: (ratio: AspectRatioPreset) => void;
  onTransitionChange: (transition: TransitionType) => void;
  onToggleCaptions: () => void;
  onUploadClick: () => void;
  onLoadSample: () => void;
}

const ASPECT_OPTIONS: AspectRatioPreset[] = ["16:9", "9:16", "1:1"];
const TRANSITION_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: "crossfade", label: "Crossfade" },
  { value: "fade-black", label: "Fade" },
  { value: "cut", label: "Cut" },
];

export function VideoMonitor({
  scenes,
  imagesMap,
  imageLoadVersion,
  currentTime,
  totalDuration,
  isPlaying,
  aspectRatio,
  transitionType,
  captionsEnabled,
  captions,
  hasVoiceover,
  isMuted,
  onTogglePlay,
  onRestart,
  onToggleMute,
  onAspectRatioChange,
  onTransitionChange,
  onToggleCaptions,
  onUploadClick,
  onLoadSample,
}: VideoMonitorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { width, height } = getResolutionForAspectRatio(aspectRatio);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const frameState = getActiveFrameState(
      scenes,
      currentTime,
      transitionType,
      DEFAULT_TRANSITION_DURATION
    );
    const caption = captionsEnabled
      ? getActiveCaption(captions, currentTime)
      : null;

    drawVideoFrame(ctx, width, height, frameState, imagesMap, caption);
  }, [
    scenes,
    imagesMap,
    imageLoadVersion,
    currentTime,
    width,
    height,
    transitionType,
    captionsEnabled,
    captions,
  ]);

  const aspectClass =
    aspectRatio === "16:9"
      ? "aspect-video max-h-[430px] w-full"
      : aspectRatio === "9:16"
        ? "aspect-[9/16] h-[410px] w-auto"
        : "aspect-square h-[410px] w-auto";

  return (
    <section
      id="preview-section"
      aria-label="Video preview monitor"
      className="flex h-full flex-col rounded-lg border border-[#22262E] bg-[#121418]"
    >
      {/* Monitor Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22262E] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display text-base font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap">
            Program Monitor
          </h1>
          <span className="text-xs text-[#6B7280] font-mono-tabular whitespace-nowrap">
            {width}×{height} · 30 fps
          </span>
        </div>

        {/* Aspect Ratio Segmented Control */}
        <div
          role="group"
          aria-label="Video aspect ratio"
          className="inline-flex items-center rounded-md bg-[#0B0C0E] p-0.5 border border-[#22262E]"
        >
          {ASPECT_OPTIONS.map((ratio) => {
            const active = aspectRatio === ratio;
            return (
              <button
                key={ratio}
                type="button"
                onClick={() => onAspectRatioChange(ratio)}
                aria-pressed={active}
                className={`h-7 rounded px-2.5 text-xs font-medium font-mono-tabular whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] ${
                  active
                    ? "bg-[#22262E] text-[#F3F4F6]"
                    : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                }`}
              >
                {ratio}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cinema Matte Viewport */}
      <div className="relative flex min-h-[200px] sm:min-h-[380px] flex-1 items-center justify-center bg-[#08090B] p-3.5 sm:p-5">
        {scenes.length > 0 ? (
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            data-testid="video-preview-canvas"
            aria-label="Composed video preview frame"
            className={`${aspectClass} rounded-sm bg-[#08090B] object-contain shadow-[0_12px_40px_rgba(0,0,0,0.65)]`}
          />
        ) : (
          <div className="flex max-w-sm flex-col items-center text-center py-8">
            <ImagePlus
              className="h-9 w-9 text-[#6B7280] mb-3"
              aria-hidden="true"
            />
            <p className="font-display text-base font-medium text-[#F3F4F6]">
              No scenes on the timeline yet
            </p>
            <p className="mt-1.5 text-sm text-[#9CA3AF] leading-relaxed">
              Upload your images and pair them with a generated voiceover to
              preview and export your video.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onUploadClick}
                className="h-10 rounded-md bg-[#E59A2B] px-4 text-sm font-semibold text-[#0B0C0E] whitespace-nowrap transition-colors hover:bg-[#F0AA40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
              >
                Add Images
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="h-10 rounded-md border border-[#2C313C] bg-[#161920] px-4 text-sm font-medium text-[#E5E7EB] whitespace-nowrap transition-colors hover:bg-[#1E222B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
              >
                Load Sample Reel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Transport & Output Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#22262E] px-4 py-3">
        {/* Left: Playback transport */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={scenes.length === 0}
            aria-label={isPlaying ? "Pause preview" : "Play preview"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-[#E59A2B] text-[#0B0C0E] transition-colors hover:bg-[#F0AA40] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0AA40]"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onRestart}
            disabled={scenes.length === 0}
            aria-label="Restart preview from beginning"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#262A33] bg-[#161920] text-[#D1D5DB] transition-colors hover:bg-[#1E222B] hover:text-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            disabled={!hasVoiceover}
            aria-label={isMuted ? "Unmute voiceover" : "Mute voiceover"}
            aria-pressed={isMuted}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#262A33] bg-[#161920] text-[#D1D5DB] transition-colors hover:bg-[#1E222B] hover:text-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div
            data-testid="timecode-readout"
            className="ml-1 font-mono-tabular text-xs text-[#D1D5DB] whitespace-nowrap"
          >
            <span>{formatTimecode(currentTime)}</span>
            <span className="mx-1.5 text-[#4B5563]">/</span>
            <span className="text-[#9CA3AF]">{formatTimecode(totalDuration)}</span>
          </div>
        </div>

        {/* Right: Transition & Captions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="transition-select"
              className="text-xs text-[#9CA3AF] whitespace-nowrap"
            >
              Transition
            </label>
            <select
              id="transition-select"
              value={transitionType}
              onChange={(e) =>
                onTransitionChange(e.target.value as TransitionType)
              }
              className="h-9 rounded-md border border-[#262A33] bg-[#0B0C0E] px-2.5 text-xs font-medium text-[#F3F4F6] focus:border-[#E59A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
            >
              {TRANSITION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleCaptions}
            aria-pressed={captionsEnabled}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] ${
              captionsEnabled
                ? "border-[#E59A2B]/60 bg-[#E59A2B]/15 text-[#F6C46D]"
                : "border-[#262A33] bg-[#161920] text-[#9CA3AF] hover:text-[#F3F4F6]"
            }`}
          >
            <Captions className="h-3.5 w-3.5" aria-hidden="true" />
            {captionsEnabled ? "Captions On" : "Captions Off"}
          </button>
        </div>
      </div>
    </section>
  );
}
