import { useRef, useState } from "react";
import type { DragEvent, MouseEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  MotionPreset,
  SceneItem,
  VoiceoverTrack,
} from "../types/studio";
import { MOTION_LABELS } from "../data/sampleProject";
import {
  calculateTimelineLayout,
  formatTimecode,
  MAX_SCENE_DURATION,
  MIN_SCENE_DURATION,
} from "../utils/timeline";

interface StoryboardTimelineProps {
  scenes: SceneItem[];
  selectedSceneId: string | null;
  currentTime: number;
  voiceover: VoiceoverTrack | null;
  onSelectScene: (sceneId: string, jumpToStart?: boolean) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onReorderScene: (fromIndex: number, toIndex: number) => void;
  onRemoveScene: (sceneId: string) => void;
  onUpdateScene: (sceneId: string, patch: Partial<SceneItem>) => void;
  onSeek: (timeSeconds: number) => void;
  onClearAll: () => void;
  onLoadSample: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const MOTION_KEYS: MotionPreset[] = [
  "zoom-in",
  "zoom-out",
  "pan-left",
  "pan-right",
  "static",
];

export function StoryboardTimeline({
  scenes,
  selectedSceneId,
  currentTime,
  voiceover,
  onSelectScene,
  onAddFiles,
  onReorderScene,
  onRemoveScene,
  onUpdateScene,
  onSeek,
  onClearAll,
  onLoadSample,
  fileInputRef,
}: StoryboardTimelineProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const trackRef = useRef<HTMLDivElement | null>(null);

  const { segments, totalDuration } = calculateTimelineLayout(scenes);
  const selectedScene =
    scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const handleTrackClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current || totalDuration <= 0) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * totalDuration);
  };

  const playheadPercent =
    totalDuration > 0
      ? Math.max(0, Math.min(100, (currentTime / totalDuration) * 100))
      : 0;

  return (
    <section
      id="storyboard-section"
      aria-label="Storyboard scenes and timeline"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col rounded-lg border transition-colors ${
        isDragOver
          ? "border-[#E59A2B] bg-[#171A21]"
          : "border-[#22262E] bg-[#121418]"
      }`}
    >
      {/* Hidden multi-image file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        aria-label="Upload scene images"
        data-testid="image-upload-input"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22262E] px-4 py-3">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-base font-semibold tracking-tight text-[#F3F4F6]">
            Storyboard & Timeline
          </h2>
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF] font-mono-tabular whitespace-nowrap">
            <span data-testid="scene-count-label">
              {scenes.length} {scenes.length === 1 ? "image" : "images"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatTimecode(totalDuration)} total</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#E59A2B] px-3.5 text-xs font-semibold text-[#0B0C0E] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F0AA40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Images
          </button>

          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#262A33] bg-[#161920] px-3 text-xs font-medium text-[#D1D5DB] whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E222B] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Load Sample
          </button>

          {scenes.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#262A33] bg-[#161920] px-3 text-xs font-medium text-[#9CA3AF] whitespace-nowrap shrink-0 transition-colors hover:border-[#DC2626]/50 hover:text-[#FCA5A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Scenes Strip or Empty Dropzone */}
      {scenes.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <Upload className="h-8 w-8 text-[#6B7280] mb-2.5" aria-hidden="true" />
          <p className="text-sm font-medium text-[#F3F4F6]">
            Drop your images here to start building a video
          </p>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Supports PNG, JPG, and WebP. Reorder frames and sync them to your
            narration.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 h-9 rounded-md border border-[#2C313C] bg-[#161920] px-4 text-xs font-medium text-[#F3F4F6] transition-colors hover:bg-[#1E222B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            Choose Files
          </button>
        </div>
      ) : (
        <div className="flex flex-col">
          {/* Scene Filmstrip */}
          <div className="flex items-stretch gap-3 overflow-x-auto px-4 py-4">
            {scenes.map((scene, idx) => {
              const isSelected = selectedScene?.id === scene.id;
              const imgFailed = failedImages[scene.id];

              return (
                <div
                  key={scene.id}
                  className={`flex w-56 shrink-0 flex-col rounded-md border transition-colors ${
                    isSelected
                      ? "border-[#E59A2B] bg-[#1A1D24]"
                      : "border-[#242830] bg-[#0F1115] hover:border-[#343A46]"
                  }`}
                >
                  {/* Thumbnail button */}
                  <button
                    type="button"
                    onClick={() => onSelectScene(scene.id, true)}
                    aria-label={`Select scene ${idx + 1}: ${scene.name}`}
                    className="group relative aspect-video w-full overflow-hidden rounded-t-[5px] bg-[#08090B] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E59A2B]"
                  >
                    {!imgFailed ? (
                      <img
                        src={scene.src}
                        alt={scene.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [scene.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#181B22] px-3 text-center text-xs text-[#9CA3AF]">
                        {scene.name}
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2.5 pb-1.5 pt-5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#F3F4F6]">
                        <span>{String(idx + 1).padStart(2, "0")}</span>
                        <span>{scene.duration.toFixed(1)}s</span>
                      </div>
                    </div>
                  </button>

                  {/* Title & Reorder/Delete Actions */}
                  <div className="flex flex-col gap-1 px-2.5 py-2">
                    <p className="truncate text-xs font-medium text-[#E5E7EB]">
                      {scene.name}
                    </p>
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-[11px] text-[#9CA3AF]">
                        {MOTION_LABELS[scene.motion]}
                      </p>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReorderScene(idx, idx - 1)}
                          disabled={idx === 0}
                          aria-label={`Move ${scene.name} earlier`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#232730] hover:text-[#F3F4F6] disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderScene(idx, idx + 1)}
                          disabled={idx === scenes.length - 1}
                          aria-label={`Move ${scene.name} later`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#232730] hover:text-[#F3F4F6] disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                        >
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveScene(scene.id)}
                          aria-label={`Remove ${scene.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#DC2626]/20 hover:text-[#FCA5A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add More Tile */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-36 shrink-0 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[#2C313C] bg-[#0D0F13] px-3 py-4 text-xs font-medium text-[#9CA3AF] transition-colors hover:border-[#E59A2B]/60 hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
            >
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
              <span>Add Images</span>
            </button>
          </div>

          {/* Selected Scene Controls Bar */}
          {selectedScene && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#22262E] bg-[#0E1014] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-medium text-[#9CA3AF] whitespace-nowrap">
                  Selected:
                </span>
                <span className="text-xs font-semibold text-[#F3F4F6] truncate max-w-[160px]">
                  {selectedScene.name}
                </span>
              </div>

              {/* Duration control */}
              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="scene-duration-slider"
                  className="text-xs text-[#9CA3AF] whitespace-nowrap"
                >
                  Duration
                </label>
                <input
                  id="scene-duration-slider"
                  type="range"
                  min={MIN_SCENE_DURATION}
                  max={MAX_SCENE_DURATION}
                  step={0.5}
                  value={selectedScene.duration}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, {
                      duration: Number(e.target.value),
                    })
                  }
                  className="w-28 accent-[#E59A2B]"
                />
                <span className="w-11 font-mono-tabular text-xs text-[#F3F4F6]">
                  {selectedScene.duration.toFixed(1)}s
                </span>
              </div>

              {/* Motion selector */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="scene-motion-select"
                  className="text-xs text-[#9CA3AF] whitespace-nowrap"
                >
                  Camera Motion
                </label>
                <select
                  id="scene-motion-select"
                  value={selectedScene.motion}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, {
                      motion: e.target.value as MotionPreset,
                    })
                  }
                  className="h-8 rounded-md border border-[#262A33] bg-[#14171D] px-2.5 text-xs font-medium text-[#F3F4F6] focus:border-[#E59A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                >
                  {MOTION_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {MOTION_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Custom Caption Override */}
              <div className="flex flex-1 min-w-[200px] items-center gap-2">
                <label
                  htmlFor="scene-caption-override"
                  className="text-xs text-[#9CA3AF] whitespace-nowrap"
                >
                  Scene Caption
                </label>
                <input
                  id="scene-caption-override"
                  type="text"
                  value={selectedScene.captionOverride ?? ""}
                  onChange={(e) =>
                    onUpdateScene(selectedScene.id, {
                      captionOverride: e.target.value,
                    })
                  }
                  placeholder="Optional override (defaults to auto-timed script)"
                  className="h-8 w-full rounded-md border border-[#262A33] bg-[#14171D] px-2.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#E59A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                />
              </div>
            </div>
          )}

          {/* Synchronized Multi-Track Timeline Scrubber */}
          <div
            id="timeline-section"
            className="border-t border-[#22262E] px-4 py-3.5"
          >
            <div className="mb-2 flex items-center justify-between text-[11px] font-mono-tabular text-[#6B7280]">
              <span>00:00.0</span>
              <span>{formatTimecode(totalDuration / 2)}</span>
              <span>{formatTimecode(totalDuration)}</span>
            </div>

            <div
              ref={trackRef}
              onClick={handleTrackClick}
              role="slider"
              tabIndex={0}
              aria-label="Timeline playhead position"
              aria-valuemin={0}
              aria-valuemax={Math.round(totalDuration * 10) / 10}
              aria-valuenow={Math.round(currentTime * 10) / 10}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  onSeek(Math.min(totalDuration, currentTime + 0.5));
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  onSeek(Math.max(0, currentTime - 0.5));
                }
              }}
              className="relative cursor-pointer select-none rounded-md border border-[#22262E] bg-[#0A0B0D] p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
            >
              {/* Video Track Blocks */}
              <div className="flex h-7 w-full gap-1">
                {segments.map((seg) => {
                  const widthPct =
                    totalDuration > 0
                      ? ((seg.endTime - seg.startTime) / totalDuration) * 100
                      : 0;
                  const active = selectedScene?.id === seg.scene.id;
                  return (
                    <div
                      key={seg.scene.id}
                      style={{ width: `${widthPct}%` }}
                      className={`flex items-center overflow-hidden rounded-[3px] border px-2 text-[11px] transition-colors ${
                        active
                          ? "border-[#E59A2B]/80 bg-[#25211A] text-[#F6C46D]"
                          : "border-[#282D37] bg-[#181C24] text-[#D1D5DB]"
                      }`}
                    >
                      <span className="truncate">
                        {String(seg.index + 1).padStart(2, "0")} {seg.scene.name}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Voiceover Audio Track */}
              <div className="mt-1.5 flex h-8 w-full items-center overflow-hidden rounded-[3px] border border-[#1E222B] bg-[#0F1218] px-1.5">
                {voiceover ? (
                  <div
                    className="flex h-full items-end gap-[2px] py-1"
                    style={{
                      width: `${Math.min(
                        100,
                        totalDuration > 0
                          ? (voiceover.duration / totalDuration) * 100
                          : 100
                      )}%`,
                    }}
                  >
                    {voiceover.peaks.map((peak, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-[1px] bg-[#E59A2B]/65"
                        style={{
                          height: `${Math.max(16, Math.round(peak * 100))}%`,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <span className="px-1.5 text-[11px] text-[#6B7280]">
                    Audio track — generate a voiceover to align narration with
                    your scenes
                  </span>
                )}
              </div>

              {/* Playhead Needle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#E59A2B]"
                style={{ left: `calc(${playheadPercent}% - 1px)` }}
              >
                <div className="h-2 w-2 -translate-x-[3px] rounded-b-sm bg-[#E59A2B]" />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
