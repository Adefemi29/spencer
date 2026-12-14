import { useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
} from "lucide-react";
import type { VoiceName, VoiceoverTrack } from "../types/studio";
import { STYLE_PRESETS, VOICE_OPTIONS } from "../data/sampleProject";
import {
  countWords,
  estimateScriptDurationSeconds,
  formatTimecode,
} from "../utils/timeline";

interface ScriptVoicePanelProps {
  script: string;
  voiceName: VoiceName;
  stylePrompt: string;
  voiceover: VoiceoverTrack | null;
  isGenerating: boolean;
  errorMessage: string | null;
  isAuditioningVoice: boolean;
  hasScenes: boolean;
  onScriptChange: (value: string) => void;
  onVoiceChange: (voice: VoiceName) => void;
  onStyleChange: (style: string) => void;
  onGenerateVoiceover: () => void;
  onToggleAuditionVoice: () => void;
  onSyncScenesToAudio: () => void;
}

export function ScriptVoicePanel({
  script,
  voiceName,
  stylePrompt,
  voiceover,
  isGenerating,
  errorMessage,
  isAuditioningVoice,
  hasScenes,
  onScriptChange,
  onVoiceChange,
  onStyleChange,
  onGenerateVoiceover,
  onToggleAuditionVoice,
  onSyncScenesToAudio,
}: ScriptVoicePanelProps) {
  const [customStyleOpen, setCustomStyleOpen] = useState(false);

  const words = countWords(script);
  const estSeconds = estimateScriptDurationSeconds(script);
  const scriptChangedSinceGeneration =
    Boolean(voiceover) &&
    voiceover!.scriptSnapshot.trim() !== script.trim();

  const activePresetId =
    STYLE_PRESETS.find((p) => p.prompt === stylePrompt)?.id ?? null;

  return (
    <section
      id="script-section"
      aria-label="Script and voiceover generator"
      className="flex h-full flex-col rounded-lg border border-[#22262E] bg-[#121418]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#22262E] px-4 py-3">
        <h2 className="font-display text-base font-semibold tracking-tight text-[#F3F4F6]">
          Script & Voiceover
        </h2>
        <div className="flex items-center gap-2 text-xs text-[#9CA3AF] font-mono-tabular whitespace-nowrap">
          <span>{words} words</span>
          <span aria-hidden="true">·</span>
          <span>~{estSeconds}s read</span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-4 p-4">
        {/* Script Textarea */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="voiceover-script"
            className="text-xs font-medium text-[#D1D5DB]"
          >
            Narration Script
          </label>
          <textarea
            id="voiceover-script"
            rows={5}
            value={script}
            onChange={(e) => onScriptChange(e.target.value)}
            placeholder="Write or paste the script you want narrated over your images..."
            className="w-full resize-y rounded-md border border-[#262A33] bg-[#0B0C0E] px-3.5 py-2.5 text-sm leading-relaxed text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#E59A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]/40"
          />
        </div>

        {/* Voice Selection */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="voice-select"
            className="text-xs font-medium text-[#D1D5DB]"
          >
            Narrator Voice
          </label>
          <select
            id="voice-select"
            value={voiceName}
            onChange={(e) => onVoiceChange(e.target.value as VoiceName)}
            className="h-10 w-full rounded-md border border-[#262A33] bg-[#0B0C0E] px-3 text-sm text-[#F3F4F6] focus:border-[#E59A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} — {v.character}
              </option>
            ))}
          </select>
        </div>

        {/* Delivery Tone */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#D1D5DB]">
              Delivery Tone
            </span>
            <button
              type="button"
              onClick={() => setCustomStyleOpen((prev) => !prev)}
              className="text-xs text-[#E59A2B] hover:text-[#F0AA40] transition-colors whitespace-nowrap"
            >
              {customStyleOpen ? "Hide custom note" : "Custom note"}
            </button>
          </div>
          <div
            role="group"
            aria-label="Delivery tone presets"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
          >
            {STYLE_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onStyleChange(preset.prompt)}
                  aria-pressed={active}
                  className={`h-9 rounded-md border px-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B] ${
                    active
                      ? "border-[#E59A2B]/70 bg-[#E59A2B]/15 text-[#F6C46D]"
                      : "border-[#262A33] bg-[#0B0C0E] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {customStyleOpen && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="custom-style-input"
              className="text-xs font-medium text-[#D1D5DB]"
            >
              Custom Voice Direction
            </label>
            <input
              id="custom-style-input"
              type="text"
              value={stylePrompt}
              onChange={(e) => onStyleChange(e.target.value)}
              placeholder="e.g. Warm, unhurried documentary narrator with subtle pauses"
              className="h-10 rounded-md border border-[#262A33] bg-[#0B0C0E] px-3 text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#E59A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
            />
          </div>
        )}

        {/* Generate Voiceover Primary Action */}
        <button
          type="button"
          onClick={onGenerateVoiceover}
          disabled={isGenerating || !script.trim()}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#F3F4F6] px-4 text-sm font-semibold text-[#0B0C0E] whitespace-nowrap transition-colors hover:bg-white active:bg-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Generating Voiceover...
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" aria-hidden="true" />
              {voiceover ? "Regenerate Voiceover" : "Generate Voiceover"}
            </>
          )}
        </button>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
          >
            <AlertCircle
              className="h-4 w-4 shrink-0 text-[#F87171] mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Generated Voiceover Audio Strip */}
        <div className="mt-auto border-t border-[#22262E] pt-3.5">
          {voiceover ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={onToggleAuditionVoice}
                    aria-label={
                      isAuditioningVoice
                        ? "Pause voiceover track"
                        : "Play voiceover track"
                    }
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#2C313C] bg-[#1A1D24] text-[#F3F4F6] transition-colors hover:bg-[#232730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                  >
                    {isAuditioningVoice ? (
                      <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current ml-0.5" aria-hidden="true" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">
                      Voiceover Ready
                    </p>
                    <p className="text-xs text-[#9CA3AF] font-mono-tabular truncate">
                      {voiceover.voiceName} · {formatTimecode(voiceover.duration)} · WAV
                    </p>
                  </div>
                </div>

                {hasScenes && (
                  <button
                    type="button"
                    onClick={onSyncScenesToAudio}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#2C313C] bg-[#161920] px-3 text-xs font-medium text-[#E5E7EB] whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E222B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A2B]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Sync Scenes
                  </button>
                )}
              </div>

              {/* Compact Waveform Preview */}
              <div
                aria-hidden="true"
                className="flex h-9 items-end gap-[2px] rounded-md bg-[#0B0C0E] px-2.5 py-1.5 border border-[#1E222B]"
              >
                {voiceover.peaks.slice(0, 64).map((peak, idx) => (
                  <div
                    key={idx}
                    className="flex-1 rounded-[1px] bg-[#E59A2B]/75"
                    style={{ height: `${Math.max(14, Math.round(peak * 100))}%` }}
                  />
                ))}
              </div>

              {scriptChangedSinceGeneration && (
                <p className="text-xs text-[#F59E0B]">
                  Script changed since last render — regenerate to update the
                  narration.
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
              <span>No voiceover track generated yet.</span>
              <span className="text-[#6B7280]">Auto-syncs with scenes</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
