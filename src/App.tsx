import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AspectRatioPreset,
  ExportedVideo,
  MotionPreset,
  SceneItem,
  TransitionType,
  VoiceName,
  VoiceoverTrack,
} from "./types/studio";
import {
  createSampleScenes,
  SAMPLE_SCRIPT,
  STYLE_PRESETS,
} from "./data/sampleProject";
import {
  buildTimedCaptions,
  calculateTimelineLayout,
  reorderScenes,
  syncScenesToAudioDuration,
} from "./utils/timeline";
import { decodeVoiceoverAudio } from "./utils/audioUtils";
import { exportVideoWithAudio, loadImageElement } from "./utils/videoEngine";
import { StudioHeader } from "./components/StudioHeader";
import { VideoMonitor } from "./components/VideoMonitor";
import { ScriptVoicePanel } from "./components/ScriptVoicePanel";
import { StoryboardTimeline } from "./components/StoryboardTimeline";
import { ExportModal } from "./components/ExportModal";

const DEFAULT_MOTIONS: MotionPreset[] = [
  "zoom-in",
  "pan-right",
  "zoom-out",
  "pan-left",
];

function formatFileLabel(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, "");
  const cleaned = withoutExt.replace(/[_-]+/g, " ").trim();
  return cleaned || "Uploaded Scene";
}

export default function App() {
  const [scenes, setScenes] = useState<SceneItem[]>(() => createSampleScenes());
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(
    "sample-1"
  );
  const [script, setScript] = useState<string>(SAMPLE_SCRIPT);
  const [voiceName, setVoiceName] = useState<VoiceName>("Charon");
  const [stylePrompt, setStylePrompt] = useState<string>(
    STYLE_PRESETS[0].prompt
  );

  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>("16:9");
  const [transitionType, setTransitionType] =
    useState<TransitionType>("crossfade");
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [voiceover, setVoiceover] = useState<VoiceoverTrack | null>(null);
  const [isGeneratingVoiceover, setIsGeneratingVoiceover] =
    useState<boolean>(false);
  const [voiceoverError, setVoiceoverError] = useState<string | null>(null);
  const [isAuditioningVoice, setIsAuditioningVoice] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);

  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportElapsed, setExportElapsed] = useState<number>(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedVideo, setExportedVideo] = useState<ExportedVideo | null>(
    null
  );

  const [imageLoadVersion, setImageLoadVersion] = useState<number>(0);
  const imagesMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const auditionAudioRef = useRef<HTMLAudioElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const uploadedUrlsRef = useRef<string[]>([]);

  const { segments, totalDuration } = useMemo(
    () => calculateTimelineLayout(scenes),
    [scenes]
  );

  const captions = useMemo(
    () => buildTimedCaptions(script, totalDuration),
    [script, totalDuration]
  );

  // Preload scene images into canvas map whenever scenes change
  useEffect(() => {
    let active = true;
    const missing = scenes.filter((s) => !imagesMapRef.current.has(s.src));
    if (missing.length === 0) return;

    Promise.allSettled(
      missing.map(async (scene) => {
        const img = await loadImageElement(scene.src);
        imagesMapRef.current.set(scene.src, img);
      })
    ).then(() => {
      if (active) {
        setImageLoadVersion((v) => v + 1);
      }
    });

    return () => {
      active = false;
    };
  }, [scenes]);

  // Keep currentTime clamped if scenes shrink or get cleared
  useEffect(() => {
    if (totalDuration === 0) {
      setIsPlaying(false);
      setCurrentTime(0);
    } else if (currentTime > totalDuration) {
      setCurrentTime(totalDuration);
    }
  }, [totalDuration, currentTime]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      uploadedUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Stop audition audio if voiceover changes
  useEffect(() => {
    if (auditionAudioRef.current) {
      auditionAudioRef.current.pause();
      auditionAudioRef.current = null;
    }
    setIsAuditioningVoice(false);
  }, [voiceover?.audioUrl]);

  // Keep preview audio element in sync with voiceover & mute
  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (voiceover?.audioUrl) {
      const audio = new Audio(voiceover.audioUrl);
      audio.muted = isMuted;
      previewAudioRef.current = audio;
    }
  }, [voiceover?.audioUrl]);

  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Main synchronized playback loop (canvas + voiceover)
  useEffect(() => {
    if (!isPlaying || totalDuration <= 0) {
      previewAudioRef.current?.pause();
      return;
    }

    // Stop isolated voiceover audition if main playback starts
    if (auditionAudioRef.current) {
      auditionAudioRef.current.pause();
      setIsAuditioningVoice(false);
    }

    let rafId = 0;
    const startOffset = currentTime >= totalDuration - 0.05 ? 0 : currentTime;
    const startWall = performance.now();

    const audio = previewAudioRef.current;
    if (audio && voiceover && startOffset < voiceover.duration) {
      audio.currentTime = startOffset;
      audio.muted = isMuted;
      audio.play().catch(() => {
        // Browser autoplay policy fallback — visual playback still runs cleanly
      });
    }

    const tick = () => {
      const elapsed = startOffset + (performance.now() - startWall) / 1000;
      if (elapsed >= totalDuration) {
        setCurrentTime(totalDuration);
        setIsPlaying(false);
        audio?.pause();
        return;
      }
      setCurrentTime(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      audio?.pause();
    };
  }, [isPlaying, totalDuration, voiceover]);

  const handleTogglePlay = useCallback(() => {
    if (scenes.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentTime >= totalDuration - 0.05) {
      setCurrentTime(0);
    }
    setIsPlaying(true);
  }, [scenes.length, isPlaying, currentTime, totalDuration]);

  const handleRestart = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (previewAudioRef.current) {
      previewAudioRef.current.currentTime = 0;
    }
  }, []);

  const handleSeek = useCallback(
    (timeSeconds: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, timeSeconds));
      setIsPlaying(false);
      setCurrentTime(clamped);
      if (previewAudioRef.current && voiceover) {
        previewAudioRef.current.currentTime = Math.min(
          voiceover.duration,
          clamped
        );
      }
    },
    [totalDuration, voiceover]
  );

  const handleSelectScene = useCallback(
    (sceneId: string, jumpToStart: boolean = false) => {
      setSelectedSceneId(sceneId);
      if (jumpToStart) {
        const seg = segments.find((s) => s.scene.id === sceneId);
        if (seg) {
          handleSeek(seg.startTime);
        }
      }
    },
    [segments, handleSeek]
  );

  const handleAddFiles = useCallback(
    (files: FileList | File[]) => {
      const imageFiles = Array.from(files).filter((file) =>
        file.type.startsWith("image/")
      );
      if (imageFiles.length === 0) return;

      const newItems: SceneItem[] = imageFiles.map((file, idx) => {
        const objectUrl = URL.createObjectURL(file);
        uploadedUrlsRef.current.push(objectUrl);
        return {
          id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: formatFileLabel(file.name),
          src: objectUrl,
          duration: 4.5,
          motion: DEFAULT_MOTIONS[(scenes.length + idx) % DEFAULT_MOTIONS.length],
        };
      });

      setScenes((prev) => {
        const combined = [...prev, ...newItems];
        return voiceover
          ? syncScenesToAudioDuration(combined, voiceover.duration, "even")
          : combined;
      });
      setSelectedSceneId(newItems[0].id);
      setExportedVideo(null);
    },
    [scenes.length, voiceover]
  );

  const handleReorderScene = useCallback(
    (fromIndex: number, toIndex: number) => {
      setScenes((prev) => reorderScenes(prev, fromIndex, toIndex));
      setExportedVideo(null);
    },
    []
  );

  const handleRemoveScene = useCallback(
    (sceneId: string) => {
      setScenes((prev) => {
        const next = prev.filter((s) => s.id !== sceneId);
        if (selectedSceneId === sceneId) {
          setSelectedSceneId(next[0]?.id ?? null);
        }
        return next;
      });
      setExportedVideo(null);
    },
    [selectedSceneId]
  );

  const handleUpdateScene = useCallback(
    (sceneId: string, patch: Partial<SceneItem>) => {
      setScenes((prev) =>
        prev.map((scene) =>
          scene.id === sceneId ? { ...scene, ...patch } : scene
        )
      );
      setExportedVideo(null);
    },
    []
  );

  const handleClearAll = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setScenes([]);
    setSelectedSceneId(null);
    setExportedVideo(null);
  }, []);

  const handleLoadSample = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    const sample = createSampleScenes();
    setScenes(
      voiceover
        ? syncScenesToAudioDuration(sample, voiceover.duration, "even")
        : sample
    );
    setSelectedSceneId(sample[0].id);
    if (!script.trim()) {
      setScript(SAMPLE_SCRIPT);
    }
    setExportedVideo(null);
  }, [voiceover, script]);

  const handleGenerateVoiceover = useCallback(async () => {
    const trimmed = script.trim();
    if (!trimmed) {
      setVoiceoverError("Please enter a narration script first.");
      return;
    }

    setIsPlaying(false);
    setIsGeneratingVoiceover(true);
    setVoiceoverError(null);

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: trimmed,
          voiceName,
          style: stylePrompt,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };

      if (!response.ok || !payload.audioBase64) {
        throw new Error(
          payload.error || `Voiceover request failed (HTTP ${response.status}).`
        );
      }

      const decoded = await decodeVoiceoverAudio(
        payload.audioBase64,
        payload.mimeType || "audio/wav"
      );

      setVoiceover((prev) => {
        if (prev?.audioUrl) {
          URL.revokeObjectURL(prev.audioUrl);
        }
        return {
          audioUrl: decoded.audioUrl,
          audioBase64: payload.audioBase64!,
          mimeType: payload.mimeType || "audio/wav",
          duration: decoded.duration,
          voiceName,
          style: stylePrompt,
          peaks: decoded.peaks,
          scriptSnapshot: trimmed,
        };
      });

      setScenes((prev) =>
        prev.length > 0
          ? syncScenesToAudioDuration(prev, decoded.duration, "even")
          : prev
      );
      setCurrentTime(0);
      setExportedVideo(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate voiceover.";
      setVoiceoverError(msg);
    } finally {
      setIsGeneratingVoiceover(false);
    }
  }, [script, voiceName, stylePrompt]);

  const handleToggleAuditionVoice = useCallback(() => {
    if (!voiceover) return;

    if (isAuditioningVoice && auditionAudioRef.current) {
      auditionAudioRef.current.pause();
      setIsAuditioningVoice(false);
      return;
    }

    setIsPlaying(false);
    const audio = auditionAudioRef.current ?? new Audio(voiceover.audioUrl);
    auditionAudioRef.current = audio;
    audio.currentTime = 0;
    audio.onended = () => setIsAuditioningVoice(false);
    audio
      .play()
      .then(() => setIsAuditioningVoice(true))
      .catch(() => setIsAuditioningVoice(false));
  }, [voiceover, isAuditioningVoice]);

  const handleSyncScenesToAudio = useCallback(() => {
    if (!voiceover || scenes.length === 0) return;
    setScenes((prev) =>
      syncScenesToAudioDuration(prev, voiceover.duration, "proportional")
    );
    setExportedVideo(null);
  }, [voiceover, scenes.length]);

  const handleStartExport = useCallback(async () => {
    if (scenes.length === 0) return;

    setIsPlaying(false);
    setExportError(null);
    setExportProgress(0);
    setExportElapsed(0);
    setIsExporting(true);

    if (exportedVideo?.url) {
      URL.revokeObjectURL(exportedVideo.url);
      setExportedVideo(null);
    }

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const result = await exportVideoWithAudio({
        scenes,
        aspectRatio,
        transitionType,
        captionsEnabled,
        captions,
        voiceover,
        onProgress: (progress, elapsed) => {
          setExportProgress(progress);
          setExportElapsed(elapsed);
        },
        signal: controller.signal,
      });
      setExportedVideo(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not export video.";
      if (message !== "Export cancelled.") {
        setExportError(message);
      }
    } finally {
      setIsExporting(false);
      exportAbortRef.current = null;
    }
  }, [
    scenes,
    aspectRatio,
    transitionType,
    captionsEnabled,
    captions,
    voiceover,
    exportedVideo,
  ]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const handleJumpToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F3F4F6]">
      <StudioHeader
        canExport={scenes.length > 0}
        onExportClick={() => setIsExportModalOpen(true)}
        onJumpToSection={handleJumpToSection}
      />

      <main
        data-playback-state={isPlaying ? "playing" : "paused"}
        data-scene-count={scenes.length}
        data-has-voiceover={voiceover ? "true" : "false"}
        className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5"
      >
        {/* Upper Deck: Video Preview Monitor + Script & Voiceover Studio */}
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
            <VideoMonitor
              scenes={scenes}
              imagesMap={imagesMapRef.current}
              imageLoadVersion={imageLoadVersion}
              currentTime={currentTime}
              totalDuration={totalDuration}
              isPlaying={isPlaying}
              aspectRatio={aspectRatio}
              transitionType={transitionType}
              captionsEnabled={captionsEnabled}
              captions={captions}
              hasVoiceover={Boolean(voiceover)}
              isMuted={isMuted}
              onTogglePlay={handleTogglePlay}
              onRestart={handleRestart}
              onToggleMute={() => setIsMuted((m) => !m)}
              onAspectRatioChange={(ratio) => {
                setAspectRatio(ratio);
                setExportedVideo(null);
              }}
              onTransitionChange={(tr) => {
                setTransitionType(tr);
                setExportedVideo(null);
              }}
              onToggleCaptions={() => {
                setCaptionsEnabled((c) => !c);
                setExportedVideo(null);
              }}
              onUploadClick={() => fileInputRef.current?.click()}
              onLoadSample={handleLoadSample}
            />
          </div>

          <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
            <ScriptVoicePanel
              script={script}
              voiceName={voiceName}
              stylePrompt={stylePrompt}
              voiceover={voiceover}
              isGenerating={isGeneratingVoiceover}
              errorMessage={voiceoverError}
              isAuditioningVoice={isAuditioningVoice}
              hasScenes={scenes.length > 0}
              onScriptChange={setScript}
              onVoiceChange={setVoiceName}
              onStyleChange={setStylePrompt}
              onGenerateVoiceover={handleGenerateVoiceover}
              onToggleAuditionVoice={handleToggleAuditionVoice}
              onSyncScenesToAudio={handleSyncScenesToAudio}
            />
          </div>
        </div>

        {/* Bottom Full-Width Dock: Storyboard Filmstrip & Multi-Track Timeline */}
        <StoryboardTimeline
          scenes={scenes}
          selectedSceneId={selectedSceneId}
          currentTime={currentTime}
          voiceover={voiceover}
          onSelectScene={handleSelectScene}
          onAddFiles={handleAddFiles}
          onReorderScene={handleReorderScene}
          onRemoveScene={handleRemoveScene}
          onUpdateScene={handleUpdateScene}
          onSeek={handleSeek}
          onClearAll={handleClearAll}
          onLoadSample={handleLoadSample}
          fileInputRef={fileInputRef}
        />
      </main>

      <ExportModal
        isOpen={isExportModalOpen}
        sceneCount={scenes.length}
        totalDuration={totalDuration}
        aspectRatio={aspectRatio}
        voiceover={voiceover}
        hasScript={Boolean(script.trim())}
        isGeneratingVoiceover={isGeneratingVoiceover}
        isExporting={isExporting}
        exportProgress={exportProgress}
        exportElapsed={exportElapsed}
        exportError={exportError}
        exportedVideo={exportedVideo}
        onClose={() => setIsExportModalOpen(false)}
        onGenerateVoiceoverFirst={handleGenerateVoiceover}
        onStartExport={handleStartExport}
        onCancelExport={handleCancelExport}
      />
    </div>
  );
}
