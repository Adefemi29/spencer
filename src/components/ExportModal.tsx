import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Mic,
  X,
} from "lucide-react";
import type {
  AspectRatioPreset,
  ExportedVideo,
  VoiceoverTrack,
} from "../types/studio";
import { formatTimecode, getResolutionForAspectRatio } from "../utils/timeline";

interface ExportModalProps {
  isOpen: boolean;
  sceneCount: number;
  totalDuration: number;
  aspectRatio: AspectRatioPreset;
  voiceover: VoiceoverTrack | null;
  hasScript: boolean;
  isGeneratingVoiceover: boolean;
  isExporting: boolean;
  exportProgress: number;
  exportElapsed: number;
  exportError: string | null;
  exportedVideo: ExportedVideo | null;
  onClose: () => void;
  onGenerateVoiceoverFirst: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ExportModal({
  isOpen,
  sceneCount,
  totalDuration,
  aspectRatio,
  voiceover,
  hasScript,
  isGeneratingVoiceover,
  isExporting,
  exportProgress,
  exportElapsed,
  exportError,
  exportedVideo,
  onClose,
  onGenerateVoiceoverFirst,
  onStartExport,
  onCancelExport,
}: ExportModalProps) {
  if (!isOpen) return null;

  const { width, height } = getResolutionForAspectRatio(aspectRatio);
  const percent = Math.round(exportProgress * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="flex w-full max-w-xl flex-col rounded-lg border border-[#282D37] bg-[#121418] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#22262E] px-5 py-4">
          <h2
            id="export-modal-title"
            className="font-display text-lg font-semibold tracking-tight text-[#F3F4F6]"
          >
            Combine & Export Video
          </h2>
          <button
            type="button"
            onClick={isExporting ? onCancelExport : onClose}
            aria-label="Close export dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA3AF] hover:bg-[#1E222B] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex flex-col gap-4 p-5">
          {/* Output Specifications Row */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9CA3AF] font-mono-tabular">
            <span>
              {aspectRatio} ({width}×{height})
            </span>
            <span aria-hidden="true">·</span>
            <span>{sceneCount} scenes</span>
            <span aria-hidden="true">·</span>
            <span>{formatTimecode(totalDuration)}</span>
            <span aria-hidden="true">·</span>
            <span className={voiceover ? "text-[#E59A2B]" : "text-[#9CA3AF]"}>
              {voiceover ? `Voiceover (${voiceover.voiceName})` : "No voiceover"}
            </span>
          </div>

          {/* Prompt to generate voiceover if script exists but audio hasn't been generated yet */}
          {!voiceover && hasScript && !isExporting && !exportedVideo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E59A2B]/35 bg-[#E59A2B]/10 px-4 py-3">
              <div className="text-xs text-[#F3F4F6]">
                <p className="font-medium">Your script has not been voiced yet.</p>
                <p className="mt-0.5 text-[#D1D5DB]">
                  Generate the voiceover first to combine narration with your
                  images, or continue to export visuals only.
                </p>
              </div>
              <button
                type="button"
                onClick={onGenerateVoiceoverFirst}
                disabled={isGeneratingVoiceover}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#F3F4F6] px-3 text-xs font-semibold text-[#0B0C0E] whitespace-nowrap shrink-0 transition-colors hover:bg-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
              >
                {isGeneratingVoiceover ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isGeneratingVoiceover ? "Generating..." : "Generate Voiceover"}
              </button>
            </div>
          )}

          {/* Active Render Progress */}
          {isExporting && (
            <div className="flex flex-col gap-3 rounded-md border border-[#22262E] bg-[#0B0C0E] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-[#F3F4F6]">
                  <Loader2
                    className="h-4 w-4 animate-spin text-[#E59A2B]"
                    aria-hidden="true"
                  />
                  Combining scenes{voiceover ? " and voiceover" : ""}...
                </span>
                <span className="font-mono-tabular text-[#D1D5DB]">
                  {formatTimecode(exportElapsed)} / {formatTimecode(totalDuration)} ({percent}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E222B]">
                <div
                  className="h-full bg-[#E59A2B] transition-all duration-150"
                  style={{ width: `${Math.max(2, percent)}%` }}
                />
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Rendering video frames in real time so audio and camera motion
                stay locked in sync.
              </p>
            </div>
          )}

          {/* Export Error */}
          {exportError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#F87171] mt-0.5"
                aria-hidden="true"
              />
              <span>{exportError}</span>
            </div>
          )}

          {/* Finished Video Preview */}
          {exportedVideo && !isExporting && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[#86EFAC]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Video ready to watch and download
                </span>
                <span className="font-mono-tabular text-[#9CA3AF]">
                  {exportedVideo.extension.toUpperCase()} ·{" "}
                  {formatBytes(exportedVideo.blob.size)} ·{" "}
                  {exportedVideo.hasAudio ? "With Voiceover" : "Silent"}
                </span>
              </div>
              <video
                src={exportedVideo.url}
                controls
                playsInline
                data-testid="exported-video-player"
                className="max-h-[300px] w-full rounded-md border border-[#22262E] bg-black"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#22262E] px-5 py-4">
          {isExporting ? (
            <button
              type="button"
              onClick={onCancelExport}
              className="h-10 rounded-md border border-[#2C313C] bg-[#161920] px-4 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#1E222B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
            >
              Cancel Render
            </button>
          ) : exportedVideo ? (
            <>
              <button
                type="button"
                onClick={onStartExport}
                className="h-10 rounded-md border border-[#2C313C] bg-[#161920] px-4 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#1E222B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
              >
                Render Again
              </button>
              <a
                href={exportedVideo.url}
                download={`montage-video.${exportedVideo.extension}`}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[#E59A2B] px-4 text-sm font-semibold text-[#0B0C0E] whitespace-nowrap transition-colors hover:bg-[#F0AA40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0AA40]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Video
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-md border border-[#2C313C] bg-[#161920] px-4 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-[#1E222B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={onStartExport}
                disabled={sceneCount === 0}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[#E59A2B] px-4 text-sm font-semibold text-[#0B0C0E] whitespace-nowrap transition-colors hover:bg-[#F0AA40] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0AA40]"
              >
                <Film className="h-4 w-4" aria-hidden="true" />
                {voiceover ? "Combine & Export Video" : "Render Video"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
