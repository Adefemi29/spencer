export function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const length = binaryString.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function extractWaveformPeaks(
  audioBuffer: AudioBuffer,
  barCount: number = 84
): number[] {
  const channelData = audioBuffer.getChannelData(0);
  if (channelData.length === 0) {
    return new Array(barCount).fill(0.15);
  }

  const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
  const rawPeaks: number[] = [];
  let maxPeak = 0;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let sumSq = 0;
    for (let j = start; j < end; j++) {
      const sample = channelData[j];
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    rawPeaks.push(rms);
    if (rms > maxPeak) maxPeak = rms;
  }

  const normalizer = maxPeak > 0.001 ? maxPeak : 1;
  return rawPeaks.map((val) =>
    Math.max(0.08, Math.min(1, Math.pow(val / normalizer, 0.72)))
  );
}

export async function decodeVoiceoverAudio(
  audioBase64: string,
  mimeType: string = "audio/wav"
): Promise<{
  audioUrl: string;
  duration: number;
  peaks: number[];
}> {
  const bytes = base64ToUint8Array(audioBase64);
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], { type: mimeType });
  const audioUrl = URL.createObjectURL(blob);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  if (AudioCtx) {
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const peaks = extractWaveformPeaks(decoded, 84);
      const duration = Math.max(0.5, Math.round(decoded.duration * 100) / 100);
      await ctx.close();
      return { audioUrl, duration, peaks };
    } catch {
      await ctx.close().catch(() => {});
    }
  }

  // Fallback to HTMLAudioElement metadata duration if AudioContext decoding fails
  const duration = await new Promise<number>((resolve) => {
    const audio = new Audio(audioUrl);
    const done = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 4;
      resolve(Math.round(dur * 100) / 100);
    };
    audio.addEventListener("loadedmetadata", done, { once: true });
    audio.addEventListener("error", () => resolve(4), { once: true });
  });

  return {
    audioUrl,
    duration,
    peaks: Array.from({ length: 84 }, (_, idx) => 0.25 + 0.5 * Math.abs(Math.sin(idx * 0.45))),
  };
}
