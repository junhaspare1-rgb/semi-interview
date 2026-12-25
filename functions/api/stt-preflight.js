import {
  ALLOWED_AUDIO_EXTENSIONS,
  buildDynamicSttPrompt,
  transcribeAudioWithFallback,
} from "../_lib/openai-stt.js";
import {
  jsonResponse,
  verifyAdminKey,
  verifyUserOrAdmin,
} from "../_lib/supabase-auth.js";

const MAX_PREFLIGHT_AUDIO_BYTES = Math.floor(1.5 * 1024 * 1024);
const DAILY_USER_LIMIT = 10;
const memoryDailyUsage = new Map();

export const PREFLIGHT_SCRIPTS = {
  process: {
    script: "CVD와 ALD의 차이는 박막의 스텝커버리지와 균일도입니다.",
    terms: [
      { label: "CVD", patterns: ["cvd", "씨브이디"] },
      { label: "ALD", patterns: ["ald", "에이엘디"] },
      { label: "박막", patterns: ["박막"] },
      { label: "스텝커버리지", patterns: ["스텝커버리지", "스텝 커버리지", "step coverage", "stepcoverage"] },
      { label: "균일도", patterns: ["균일도", "유니포미티", "uniformity"] },
    ],
  },
  "package-test": {
    script: "HBM 패키징에서는 TSV와 언더필 공정의 방열 신뢰성이 중요합니다.",
    terms: [
      { label: "HBM", patterns: ["hbm", "에이치비엠"] },
      { label: "TSV", patterns: ["tsv", "티에스브이"] },
      { label: "언더필", patterns: ["언더필", "underfill", "언더 필"] },
      { label: "방열", patterns: ["방열", "열방출", "열 관리"] },
      { label: "신뢰성", patterns: ["신뢰성", "reliability"] },
    ],
  },
  device: {
    script: "MOSFET 미세화에서는 문턱전압 변동과 단채널 효과를 제어해야 합니다.",
    terms: [
      { label: "MOSFET", patterns: ["mosfet", "모스펫", "모스팻"] },
      { label: "문턱전압", patterns: ["문턱전압", "문턱 전압", "vth", "threshold"] },
      { label: "단채널", patterns: ["단채널", "short channel", "숏채널"] },
      { label: "효과", patterns: ["효과", "effect"] },
      { label: "제어", patterns: ["제어", "억제"] },
    ],
  },
  personality: {
    script: "협업 과정에서 문제 원인을 데이터로 분석해 해결한 경험이 있습니다.",
    terms: [
      { label: "협업", patterns: ["협업", "협력"] },
      { label: "문제", patterns: ["문제"] },
      { label: "데이터", patterns: ["데이터"] },
      { label: "분석", patterns: ["분석"] },
      { label: "경험", patterns: ["경험"] },
    ],
  },
};

const isUploadedFile = (value) =>
  Boolean(
    value &&
      typeof value === "object" &&
      typeof value.size === "number" &&
      typeof value.arrayBuffer === "function",
  );

const detectAudioExtension = (audio) => {
  const fileType = String(audio?.type || "").toLowerCase();
  const fileName = String(audio?.name || "").toLowerCase();

  if (fileType.includes("webm") || fileName.endsWith(".webm")) return "webm";
  if (fileType.includes("mp4") || fileName.endsWith(".mp4")) return "mp4";
  if (fileType.includes("m4a") || fileType.includes("aac") || fileName.endsWith(".m4a")) return "m4a";
  if (fileType.includes("ogg") || fileName.endsWith(".ogg")) return "ogg";
  if (fileType.includes("wav") || fileName.endsWith(".wav")) return "wav";
  return "";
};

const utcDateKey = () => new Date().toISOString().slice(0, 10);

const consumeDailyPreflightQuota = async (userId, env) => {
  const kv = env.WAITLIST_KV || env.FEEDBACK_KV || null;
  const dateKey = utcDateKey();
  const key = `stt_preflight:${dateKey}:${userId}`;

  if (kv && typeof kv.get === "function" && typeof kv.put === "function") {
    try {
      const current = Number(await kv.get(key)) || 0;
      if (current >= DAILY_USER_LIMIT) {
        return { ok: false, remaining: 0 };
      }
      await kv.put(key, String(current + 1), { expirationTtl: 60 * 60 * 26 });
      return { ok: true, remaining: Math.max(0, DAILY_USER_LIMIT - (current + 1)) };
    } catch (error) {
      // Fall back to in-memory counter if KV is temporarily unavailable.
    }
  }

  for (const existingKey of memoryDailyUsage.keys()) {
    if (!existingKey.startsWith(`stt_preflight:${dateKey}:`)) {
      memoryDailyUsage.delete(existingKey);
    }
  }
  const current = Number(memoryDailyUsage.get(key)) || 0;
  if (current >= DAILY_USER_LIMIT) {
    return { ok: false, remaining: 0 };
  }
  memoryDailyUsage.set(key, current + 1);
  return { ok: true, remaining: Math.max(0, DAILY_USER_LIMIT - (current + 1)) };
};

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestGet = async ({ request, env }) => {
  const adminCheck = verifyAdminKey(request, env);
  if (!adminCheck.ok) {
    return jsonResponse(
      { ok: false, isAdmin: false, configured: adminCheck.configured, message: adminCheck.message },
      adminCheck.status,
    );
  }
  return jsonResponse({
    ok: true,
    isAdmin: true,
    hasOpenAiKey: Boolean(String(env.OPENAI_API_KEY || "").trim()),
    sttModel: String(env.AI_STT_MODEL || "gpt-transcribe").trim(),
    scoreModel: String(env.AI_SCORE_MODEL || "gpt-5.4-mini").trim(),
  });
};

export const onRequestPost = async ({ request, env }) => {
  const apiKey = String(env.OPENAI_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, message: "음성 인식 서버 설정(OPENAI_API_KEY)이 필요합니다." }, 503);
  }

  const auth = await verifyUserOrAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  if (!auth.isAdmin && auth.user?.id) {
    const quota = await consumeDailyPreflightQuota(auth.user.id, env);
    if (!quota.ok) {
      return jsonResponse(
        { ok: false, code: "PREFLIGHT_LIMIT", message: "오늘 무료 사전 음성 인식 테스트 횟수(10회)를 모두 사용했습니다." },
        429,
      );
    }
  }

  let formData;
  try {
    formData = await request.formData();
  } catch (error) {
    return jsonResponse({ ok: false, message: "multipart/form-data 요청만 지원합니다." }, 400);
  }

  const audio = formData.get("audio");
  if (!isUploadedFile(audio) || audio.size <= 0) {
    return jsonResponse({ ok: false, message: "테스트 음성 파일이 필요합니다." }, 400);
  }
  if (audio.size > MAX_PREFLIGHT_AUDIO_BYTES) {
    return jsonResponse({ ok: false, message: "사전 테스트 음성은 8초 이내로 짧게 녹음해 주세요." }, 413);
  }

  const audioExt = detectAudioExtension(audio);
  const safeExt = ALLOWED_AUDIO_EXTENSIONS.has(audioExt) ? audioExt : "webm";
  const rawRole = String(formData.get("roleId") || "process").trim().toLowerCase();
  const roleId = Object.prototype.hasOwnProperty.call(PREFLIGHT_SCRIPTS, rawRole) ? rawRole : "process";
  const def = PREFLIGHT_SCRIPTS[roleId];

  const sttPrompt = buildDynamicSttPrompt({
    roleId,
    question: def.script,
    keywords: def.terms.map((item) => item.label),
  });

  try {
    const { transcript, modelUsed } = await transcribeAudioWithFallback({
      apiKey,
      preferredModel: env.AI_STT_MODEL || "gpt-transcribe",
      audio,
      fileName: `preflight.${safeExt}`,
      sttPrompt,
    });

    const haystack = String(transcript || "").toLowerCase();
    const matchedTerms = [];
    const missedTerms = [];

    for (const term of def.terms) {
      const hit = term.patterns.some((pattern) => haystack.includes(pattern.toLowerCase()));
      if (hit) {
        matchedTerms.push(term.label);
      } else {
        missedTerms.push(term.label);
      }
    }

    const ratio = def.terms.length > 0 ? matchedTerms.length / def.terms.length : 0;
    let quality = "low";
    if (transcript && transcript.length >= 4) {
      if (ratio >= 0.75) {
        quality = "good";
      } else if (ratio >= 0.4) {
        quality = "warn";
      }
    }

    return jsonResponse({
      ok: true,
      roleId,
      script: def.script,
      transcript,
      model: modelUsed,
      matchedTerms,
      missedTerms,
      matchRatio: Number(ratio.toFixed(2)),
      quality,
    });
  } catch (error) {
    return jsonResponse({ ok: false, message: error?.message || "사전 음성 인식 테스트에 실패했습니다." }, 500);
  }
};
