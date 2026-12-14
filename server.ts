import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const MAX_SCRIPT_CHARS = 5000;
const MAX_STYLE_CHARS = 240;

let cachedTtsAi: GoogleGenAI | null = null;

function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("MISSING_API_KEY");
  }
  if (!cachedTtsAi) {
    // speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedTtsAi;
}

function getErrorStatus(err: unknown): number {
  if (typeof err === "object" && err !== null) {
    const maybe = err as { status?: number; code?: number; statusCode?: number };
    const code = maybe.status ?? maybe.code ?? maybe.statusCode;
    if (typeof code === "number" && code >= 400 && code < 600) {
      return code;
    }
  }
  return 500;
}

async function generateSpeechWithRetry(
  client: GoogleGenAI,
  script: string,
  voiceName: string,
  style: string
) {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const part: {
        text: string;
        speechMetadata?: { style: string };
      } = { text: script };

      if (style) {
        part.speechMetadata = { style };
      }

      const response = await client.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      return response;
    } catch (err) {
      lastError = err;
      const status = getErrorStatus(err);
      const retryable = status === 429 || status >= 500;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      const rawScript =
        typeof req.body?.script === "string" ? req.body.script.trim() : "";
      const rawVoice =
        typeof req.body?.voiceName === "string" ? req.body.voiceName.trim() : "Kore";
      const rawStyle =
        typeof req.body?.style === "string" ? req.body.style.trim() : "";

      if (!rawScript) {
        res.status(400).json({ error: "Please enter a script before generating a voiceover." });
        return;
      }
      if (rawScript.length > MAX_SCRIPT_CHARS) {
        res.status(400).json({
          error: `Script is too long (${rawScript.length} characters). Keep it under ${MAX_SCRIPT_CHARS} characters.`,
        });
        return;
      }
      if (!ALLOWED_VOICES.has(rawVoice)) {
        res.status(400).json({ error: `Unsupported voice "${rawVoice}".` });
        return;
      }

      const safeStyle = rawStyle.slice(0, MAX_STYLE_CHARS);
      const ttsClient = getTtsClient();

      const response = await generateSpeechWithRetry(
        ttsClient,
        rawScript,
        rawVoice,
        safeStyle
      );

      const inlineData =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioBase64 = inlineData?.data;
      const mimeType = inlineData?.mimeType || "audio/wav";

      if (!audioBase64) {
        res.status(502).json({
          error: "The speech service returned an empty audio response. Please try again.",
        });
        return;
      }

      res.json({
        audioBase64,
        mimeType,
        voiceName: rawVoice,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown speech synthesis error";

      if (message === "MISSING_API_KEY") {
        res.status(500).json({
          error:
            "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const status = getErrorStatus(err);
      if (status === 403 || message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED")) {
        res.status(status).json({
          error:
            "Voiceover generation was rejected by the API key. Check your key in Settings > Secrets.",
        });
        return;
      }
      if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({
          error:
            "Voiceover rate limit reached. Wait a moment and try again, or upgrade your API key quota.",
        });
        return;
      }

      console.error("[/api/tts] Error:", err);
      res.status(status).json({
        error: `Could not generate voiceover: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Montage studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
