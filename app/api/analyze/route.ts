import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  NUTRITION_RESPONSE_SCHEMA,
  NUTRITION_SYSTEM_INSTRUCTION,
  NUTRITION_USER_PROMPT,
  validateAndEnforceNutritionResult,
} from "@/utils/prompt";
import {
  checkRateLimit,
  getClientIp,
  isAllowedOrigin,
  rateLimitHeaders,
  validateBase64Image,
  verifyTurnstileIfEnabled,
} from "@/utils/security";

// Rantai model rollback otomatis: 3.8 Flash -> 3.7 Flash -> 3.6 Flash (tanpa hydrogen)
const DEFAULT_MODEL_FALLBACK_CHAIN = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
] as const;

const FALLBACK_STATUS_CODES = new Set([404, 408, 429, 500, 502, 503, 504]);

function getErrorStatus(error: unknown): number | undefined {
  const errObj = error as { status?: number; statusCode?: number; message?: string } | null;
  if (typeof errObj?.status === "number") return errObj.status;
  if (typeof errObj?.statusCode === "number") return errObj.statusCode;
  if (typeof errObj?.message === "string") {
    const match = /\b(404|408|429|500|502|503|504)\b/.exec(errObj.message);
    if (match) return Number(match[1]);
  }
  return undefined;
}

function resolveModelChain(): string[] {
  const override = process.env.GEMINI_MODEL?.trim();
  if (!override) {
    return [...DEFAULT_MODEL_FALLBACK_CHAIN];
  }
  return [
    override,
    ...DEFAULT_MODEL_FALLBACK_CHAIN.filter((m) => m !== override),
  ];
}

export async function POST(req: Request) {
  try {
    if (!isAllowedOrigin(req)) {
      return NextResponse.json(
        { error: "Permintaan tidak diizinkan." },
        { status: 403 }
      );
    }

    const clientIp = getClientIp(req);
    const rateLimit = await checkRateLimit(`analyze:${clientIp}`, 10, 60_000);
    const rlHeaders = rateLimitHeaders(rateLimit);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan tunggu sebentar sebelum mencoba lagi." },
        { status: 429, headers: rlHeaders }
      );
    }

    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("Analyze API configuration error: GOOGLE_API_KEY is not set.");
      return NextResponse.json(
        { error: "Layanan pemindai sedang tidak tersedia saat ini." },
        { status: 503, headers: rlHeaders }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400, headers: rlHeaders }
      );
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400, headers: rlHeaders }
      );
    }

    const { image, turnstileToken } = body as {
      image?: unknown;
      turnstileToken?: unknown;
    };

    const turnstileCheck = await verifyTurnstileIfEnabled(turnstileToken, clientIp);
    if (!turnstileCheck.ok) {
      return turnstileCheck.response;
    }

    const validatedImage = validateBase64Image(image);
    if (!validatedImage.ok) {
      return NextResponse.json(
        { error: validatedImage.error },
        { status: validatedImage.status, headers: rlHeaders }
      );
    }

    const { mimeType, base64Data } = validatedImage.value;
    const modelChain = resolveModelChain();
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

    let rawText: string | undefined;
    let lastError: unknown = null;

    for (let i = 0; i < modelChain.length; i++) {
      const modelName = modelChain[i];
      const hasNextModel = i < modelChain.length - 1;

      try {
        const interaction = await ai.interactions.create(
          {
            model: modelName,
            store: false, // Privasi: jangan simpan foto pengguna di server Google Interactions
            system_instruction: NUTRITION_SYSTEM_INSTRUCTION,
            input: [
              {
                type: "text",
                text: NUTRITION_USER_PROMPT,
              },
              {
                type: "image",
                data: base64Data,
                mime_type: mimeType,
              },
            ],
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: NUTRITION_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
            },
          },
          {
            // Jangan retry lama di model yang sedang overload; langsung rollback ke model berikutnya
            maxRetries: 0,
            timeout: 20_000,
          }
        );

        if (interaction.output_text) {
          rawText = interaction.output_text;
          break;
        }

        lastError = new Error(`Empty output from ${modelName}`);
        if (hasNextModel) {
          console.warn("Analyze API empty output, falling back:", {
            failedModel: modelName,
            nextModel: modelChain[i + 1],
          });
        }
      } catch (err: unknown) {
        lastError = err;
        const status = getErrorStatus(err);
        const shouldFallback =
          hasNextModel && (status === undefined || FALLBACK_STATUS_CODES.has(status));

        if (shouldFallback) {
          console.warn("Analyze API model fallback:", {
            failedModel: modelName,
            status,
            nextModel: modelChain[i + 1],
          });
          continue;
        }

        throw err;
      }
    }

    if (!rawText) {
      if (lastError) {
        throw lastError;
      }
      return NextResponse.json(
        { error: "Gagal membaca label nutrisi. Pastikan foto jelas dan coba lagi." },
        { status: 502, headers: rlHeaders }
      );
    }

    const cleanedText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleanedText);
    } catch {
      return NextResponse.json(
        { error: "Respons analisis tidak valid. Silakan coba foto label yang lebih jelas." },
        { status: 502, headers: rlHeaders }
      );
    }

    // Validasi skema + penegakan ambang gula deterministik PP No. 28/2024 di sisi server
    const enforcedResult = validateAndEnforceNutritionResult(parsedJson);
    if (!enforcedResult) {
      return NextResponse.json(
        { error: "Data hasil analisis tidak lengkap. Silakan coba lagi." },
        { status: 502, headers: rlHeaders }
      );
    }

    return NextResponse.json(enforcedResult, { headers: rlHeaders });
  } catch (error: unknown) {
    const errObj = error as { status?: number; statusCode?: number; message?: string } | null;
    const status = getErrorStatus(error);
    console.error("Analyze API Error:", { status, message: errObj?.message?.slice(0, 200) });

    if (status === 503) {
      return NextResponse.json(
        { error: "Layanan pemindai saat ini sedang sibuk karena tingginya permintaan. Silakan coba beberapa saat lagi." },
        { status: 503 }
      );
    }

    if (status === 429) {
      return NextResponse.json(
        { error: "Kuota layanan pemindai sementara penuh. Silakan coba beberapa saat lagi." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "Gagal memproses gambar. Pastikan gambar jelas dan coba lagi." },
      { status: 500 }
    );
  }
}
