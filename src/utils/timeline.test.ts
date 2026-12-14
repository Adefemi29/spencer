import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTimedCaptions,
  calculateTimelineLayout,
  estimateScriptDurationSeconds,
  formatTimecode,
  getActiveCaption,
  getActiveFrameState,
  getMotionTransform,
  reorderScenes,
  syncScenesToAudioDuration,
} from "./timeline";
import type { SceneItem } from "../types/studio";

const sampleScenes: SceneItem[] = [
  { id: "s1", name: "Dawn", src: "/a.jpg", duration: 4, motion: "zoom-in" },
  { id: "s2", name: "Craft", src: "/b.jpg", duration: 5, motion: "pan-left" },
  { id: "s3", name: "Atrium", src: "/c.jpg", duration: 3, motion: "zoom-out" },
];

test("formatTimecode handles valid, zero, and invalid inputs", () => {
  assert.equal(formatTimecode(0), "00:00.0");
  assert.equal(formatTimecode(4.26), "00:04.3");
  assert.equal(formatTimecode(65.5), "01:05.5");
  assert.equal(formatTimecode(-5), "00:00.0");
  assert.equal(formatTimecode(Number.NaN), "00:00.0");
});

test("calculateTimelineLayout computes contiguous segments and exact total", () => {
  const { segments, totalDuration } = calculateTimelineLayout(sampleScenes);
  assert.equal(segments.length, 3);
  assert.equal(segments[0].startTime, 0);
  assert.equal(segments[0].endTime, 4);
  assert.equal(segments[1].startTime, 4);
  assert.equal(segments[1].endTime, 9);
  assert.equal(segments[2].startTime, 9);
  assert.equal(segments[2].endTime, 12);
  assert.equal(totalDuration, 12);
});

test("syncScenesToAudioDuration distributes exact voiceover length evenly and proportionally", () => {
  const evenSynced = syncScenesToAudioDuration(sampleScenes, 15.6, "even");
  const evenTotal = evenSynced.reduce((sum, s) => sum + s.duration, 0);
  assert.ok(Math.abs(evenTotal - 15.6) < 0.02);
  assert.equal(evenSynced[0].duration, 5.2);

  const propSynced = syncScenesToAudioDuration(sampleScenes, 24, "proportional");
  const propTotal = propSynced.reduce((sum, s) => sum + s.duration, 0);
  assert.ok(Math.abs(propTotal - 24) < 0.02);
  assert.equal(propSynced[0].duration, 8);
  assert.equal(propSynced[1].duration, 10);
  assert.equal(propSynced[2].duration, 6);
});

test("buildTimedCaptions creates monotonic captions spanning totalDuration", () => {
  const script =
    "Before the city wakes, morning mist settles over the coastal cliffs. Inside the studio, light traces every careful line of timber and stone.";
  const captions = buildTimedCaptions(script, 16);
  assert.ok(captions.length >= 2);
  assert.equal(captions[0].startTime, 0);
  assert.equal(captions[captions.length - 1].endTime, 16);

  for (let i = 1; i < captions.length; i++) {
    assert.ok(captions[i].startTime >= captions[i - 1].endTime - 0.002);
    assert.ok(captions[i].endTime > captions[i].startTime);
  }

  const activeMid = getActiveCaption(captions, 8);
  assert.ok(activeMid && activeMid.length > 0);
});

test("getActiveFrameState returns crossfade blend near scene boundaries", () => {
  const mid = getActiveFrameState(sampleScenes, 2, "crossfade", 0.6);
  assert.ok(mid);
  assert.equal(mid.currentIndex, 0);
  assert.equal(mid.incomingIndex, null);
  assert.equal(mid.transitionAlpha, 0);

  const boundary = getActiveFrameState(sampleScenes, 3.8, "crossfade", 0.6);
  assert.ok(boundary);
  assert.equal(boundary.currentIndex, 0);
  assert.equal(boundary.incomingIndex, 1);
  assert.ok(boundary.transitionAlpha > 0 && boundary.transitionAlpha < 1);
});

test("getMotionTransform stays within safe zoom and pan bounds", () => {
  const startZoom = getMotionTransform("zoom-in", 0);
  const endZoom = getMotionTransform("zoom-in", 1);
  assert.equal(startZoom.scale, 1);
  assert.ok(endZoom.scale > 1.08 && endZoom.scale <= 1.11);

  const panStart = getMotionTransform("pan-left", 0);
  const panEnd = getMotionTransform("pan-left", 1);
  assert.ok(panStart.offsetX > 0 && panEnd.offsetX < 0);
});

test("reorderScenes moves items immutably without altering original array", () => {
  const moved = reorderScenes(sampleScenes, 0, 2);
  assert.deepEqual(
    moved.map((s) => s.id),
    ["s2", "s3", "s1"]
  );
  assert.deepEqual(
    sampleScenes.map((s) => s.id),
    ["s1", "s2", "s3"]
  );
});

test("estimateScriptDurationSeconds scales with word count", () => {
  assert.equal(estimateScriptDurationSeconds("   "), 0);
  const dur = estimateScriptDurationSeconds(
    "One two three four five six seven eight nine ten eleven twelve"
  );
  assert.ok(dur >= 4 && dur <= 6);
});
