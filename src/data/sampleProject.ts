import type { MotionPreset, SceneItem, VoiceName } from "../types/studio";

export interface VoiceOption {
  id: VoiceName;
  label: string;
  character: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Charon",
    label: "Charon",
    character: "Deep documentary narrator",
  },
  {
    id: "Kore",
    label: "Kore",
    character: "Warm editorial voice",
  },
  {
    id: "Puck",
    label: "Puck",
    character: "Bright energetic storyteller",
  },
  {
    id: "Fenrir",
    label: "Fenrir",
    character: "Bold cinema trailer tone",
  },
  {
    id: "Zephyr",
    label: "Zephyr",
    character: "Calm reflective narration",
  },
];

export interface StylePreset {
  id: string;
  label: string;
  prompt: string;
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "documentary",
    label: "Documentary",
    prompt: "Measured, warm cinema documentary narrator with natural pauses",
  },
  {
    id: "storyteller",
    label: "Storyteller",
    prompt: "Expressive, intimate storyteller speaking with gentle warmth",
  },
  {
    id: "commercial",
    label: "Commercial",
    prompt: "Confident, crisp, modern commercial voiceover with bright energy",
  },
  {
    id: "explainer",
    label: "Explainer",
    prompt: "Clear, approachable narrator with steady rhythm and crisp diction",
  },
];

export const MOTION_LABELS: Record<MotionPreset, string> = {
  "zoom-in": "Zoom In",
  "zoom-out": "Zoom Out",
  "pan-left": "Pan Left",
  "pan-right": "Pan Right",
  static: "Static",
};

export const SAMPLE_SCRIPT =
  "Before the coast wakes, first light slips across the cliffs and settles into quiet concrete. Inside the studio, every angle begins as ink on heavy paper, measured with patience and craft. By midmorning, sunlight carves warmth across travertine and cedar. And when dusk folds over the northern harbor, only the glow of steady work remains.";

export function createSampleScenes(): SceneItem[] {
  return [
    {
      id: "sample-1",
      name: "Coastal Observatory",
      src: "/src/assets/images/sample_scene_dawn_horizon_1797233923919.jpg",
      duration: 5.0,
      motion: "zoom-in",
    },
    {
      id: "sample-2",
      name: "Architect Workbench",
      src: "/src/assets/images/sample_scene_studio_craft_1797233922594.jpg",
      duration: 5.0,
      motion: "pan-right",
    },
    {
      id: "sample-3",
      name: "Sunlit Cedar Atrium",
      src: "/src/assets/images/sample_scene_glass_atrium_1797233922908.jpg",
      duration: 5.0,
      motion: "zoom-out",
    },
    {
      id: "sample-4",
      name: "Nordic Harbor Dusk",
      src: "/src/assets/images/sample_scene_twilight_harbor_1797233923345.jpg",
      duration: 5.0,
      motion: "pan-left",
    },
  ];
}
