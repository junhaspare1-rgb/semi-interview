const MAX_TEXT_LENGTH = 6000;

export const ALLOWED_AUDIO_EXTENSIONS = new Set(["webm", "mp4", "m4a", "ogg", "wav"]);

export const ROLE_STT_PROMPTS = {
  process: [
    "이 음성은 한국어로 진행되는 반도체 공정기술/양산기술 모의면접 답변입니다.",
    "반도체 용어와 영어 약어를 원문 표기 그대로 보존해 전사하세요.",
    "자주 등장하는 용어: 포토, 노광, PR, 레지스트, EUV, DUV, ArF, KrF, DOF, Depth of Focus, CD, Overlay, Etch, 식각, 건식식각, 습식식각, RIE, 증착, Deposition, CVD, PECVD, LPCVD, PVD, ALD, CMP, 산화, Oxidation, 이온주입, Implant, Anneal, 수율, Yield, 불량, Lot, Wafer, Chamber, Recipe, SPC, FDC, DOE, 균일도, Uniformity, Step Coverage, 스텝커버리지, 선택비, Selectivity, 플라즈마, Plasma, RF Power, ESC, PM.",
  ].join("\n"),
  "package-test": [
    "이 음성은 한국어로 진행되는 반도체 Package & Test(후공정/패키징/테스트) 모의면접 답변입니다.",
    "반도체 후공정 용어와 영어 약어를 원문 표기 그대로 보존해 전사하세요.",
    "자주 등장하는 용어: HBM, TSV, Micro Bump, Underfill, RDL, Fan-Out, Wafer Level Package, WLP, CoWoS, Interposer, Wire Bonding, Flip Chip, Hybrid Bonding, EMC, Molding, Warpage, EDS, ATE, Probe Card, FT, Burn-In, DFT, Reliability, 신뢰성, HTOL, TC, THB, Reflow, Delamination, Void.",
  ].join("\n"),
  device: [
    "이 음성은 한국어로 진행되는 반도체 소자(Device) 직무 모의면접 답변입니다.",
    "반도체 물성 및 소자 용어와 영어 약어를 원문 표기 그대로 보존해 전사하세요.",
    "자주 등장하는 용어: MOSFET, CMOS, Vth, 문턱전압, DIBL, SCE, Short Channel Effect, Subthreshold Swing, SS, FinFET, GAA, Nanosheet, DRAM, NAND, 1T1C, V-NAND, BTI, NBTI, PBTI, HCI, TDDB, Bandgap, Mobility, 이동도, High-k, HKMG, Metal Gate, Work Function, 일함수, Channel, Depletion, Inversion, 누설전류, GIDL, SPICE, BSIM.",
  ].join("\n"),
  personality: [
    "이 음성은 한국어로 진행되는 반도체 직무 인성 면접 답변입니다.",
    "지원자의 경험, 협업, 갈등 해결, 지원동기, 직무 적합성, 프로젝트 관련 단어와 수치를 자연스럽고 정확하게 전사하세요.",
  ].join("\n"),
};

export const cleanSttText = (value, maxLength = MAX_TEXT_LENGTH) =>
  String(value || "")
    .trim()
    .slice(0, maxLength);

export const compactSttText = (value, maxLength = 260) =>
  cleanSttText(value, maxLength)
    .replace(/\s+/g, " ")
    .trim();

export const readOpenAiErrorMessage = async (response, fallbackMessage) => {
  const responseText = await response.text().catch(() => "");
  try {
    const payload = responseText ? JSON.parse(responseText) : {};
    return payload.error?.message || payload.message || `${fallbackMessage} (HTTP ${response.status})`;
  } catch (error) {
    const excerpt = compactSttText(responseText);
    if (!excerpt) return `${fallbackMessage} (HTTP ${response.status})`;
    if (excerpt.startsWith("<!DOCTYPE html") || excerpt.startsWith("<html")) {
      return `${fallbackMessage} (HTTP ${response.status}). AI 제공업체 또는 Cloudflare에서 HTML 오류 페이지를 반환했습니다.`;
    }
    return `${fallbackMessage} (HTTP ${response.status}): ${excerpt}`;
  }
};

export const buildDynamicSttPrompt = ({ roleId = "process", question = "", category = "", keywords = [] } = {}) => {
  const base = ROLE_STT_PROMPTS[roleId] || ROLE_STT_PROMPTS.process;
  const parts = [base];
  const safeCategory = cleanSttText(category, 80);
  const safeQuestion = compactSttText(question, 220);
  const safeKeywords = Array.isArray(keywords)
    ? keywords
        .map((item) => cleanSttText(item, 60))
        .filter(Boolean)
        .slice(0, 25)
    : [];

  if (safeCategory) {
    parts.push(`출제 카테고리: ${safeCategory}`);
  }
  if (safeQuestion) {
    parts.push(`면접 질문: ${safeQuestion}`);
  }
  if (safeKeywords.length > 0) {
    parts.push(`핵심 반도체 용어·약어(발음이 비슷하면 아래 표기를 우선 사용): ${safeKeywords.join(", ")}`);
  }
  parts.push("무음이거나 들리지 않는 구간에서 프롬프트 문장을 임의로 만들어내지 마세요.");

  // Keep prompt concise for Whisper/transcribe token budgets.
  return parts.join("\n").slice(0, 1200);
};

export const transcribeAudioWithFallback = async ({
  apiKey,
  preferredModel = "gpt-transcribe",
  audio,
  fileName = "answer.webm",
  sttPrompt = "",
}) => {
  const primary = String(preferredModel || "gpt-transcribe").trim() || "gpt-transcribe";

  const callTranscribe = async (model, useAutoChunking) => {
    const body = new FormData();
    body.append("file", audio, fileName);
    body.append("model", model);
    body.append("response_format", "json");
    body.append("language", "ko");
    body.append("temperature", "0");
    if (!model.includes("diarize") && sttPrompt) {
      body.append("prompt", sttPrompt);
    }
    if (useAutoChunking) {
      body.append("chunking_strategy", "auto");
    }

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body,
    });
    return response;
  };

  let modelUsed = primary;
  let response = await callTranscribe(primary, primary.startsWith("gpt-4o"));

  // Automatic fallback if preferred model is unavailable or rejects parameters.
  if (!response.ok && (response.status === 400 || response.status === 404) && primary !== "gpt-4o-transcribe") {
    modelUsed = "gpt-4o-transcribe";
    response = await callTranscribe(modelUsed, true);
  }

  if (!response.ok) {
    throw new Error(await readOpenAiErrorMessage(response, "음성 전사 요청에 실패했습니다."));
  }

  const payload = await response.json().catch(() => ({}));
  return {
    transcript: cleanSttText(payload.text, MAX_TEXT_LENGTH),
    modelUsed,
  };
};

const normalizeForEditCompare = (text) =>
  String(text || "")
    .replace(/\s+/g, " ")
    .trim();

const levenshteinDistance = (a, b) => {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Uint32Array(n + 1);
  let curr = new Uint32Array(n + 1);
  for (let j = 0; j <= n; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev[j - 1] + cost;
      curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
};

export const computeTranscriptEditStats = (originalText, editedText, maxEditRatio = 0.28) => {
  const normOrig = normalizeForEditCompare(originalText);
  const normEdit = normalizeForEditCompare(editedText);

  if (!normEdit || normEdit.length < 2) {
    return { allowed: false, editRatio: 1, similarity: 0, lengthDelta: normEdit.length - normOrig.length };
  }
  if (normEdit === normOrig) {
    return { allowed: true, editRatio: 0, similarity: 1, lengthDelta: 0 };
  }

  const dist = levenshteinDistance(normOrig, normEdit);
  const baseLen = Math.max(normOrig.length, 1);
  const denom = Math.max(normOrig.length, normEdit.length, 1);
  const editRatio = dist / denom;
  const maxGrowth = Math.max(35, Math.ceil(baseLen * 0.3));
  const lengthDelta = normEdit.length - normOrig.length;
  const allowed = editRatio <= maxEditRatio && lengthDelta <= maxGrowth;

  return {
    allowed,
    editRatio: Number(editRatio.toFixed(4)),
    similarity: Number(Math.max(0, 1 - editRatio).toFixed(4)),
    lengthDelta,
  };
};

const toBase64Url = (bytes) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const fromBase64Url = (value) => {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const importHmacKey = async (secret) => {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(String(secret || "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
};

export const signTranscribeTicket = async (payloadObj, secret) => {
  const enc = new TextEncoder();
  const bodyBytes = enc.encode(JSON.stringify(payloadObj || {}));
  const bodyPart = toBase64Url(bodyBytes);
  const key = await importHmacKey(secret);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(bodyPart));
  const sigPart = toBase64Url(new Uint8Array(sigBuffer));
  return `${bodyPart}.${sigPart}`;
};

export const verifyTranscribeTicket = async (token, secret) => {
  if (typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx >= token.length - 1) return null;

  const bodyPart = token.slice(0, dotIdx);
  const sigPart = token.slice(dotIdx + 1);
  if (!bodyPart || !sigPart) return null;

  try {
    const enc = new TextEncoder();
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigPart);
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(bodyPart));
    if (!valid) return null;

    const jsonBytes = fromBase64Url(bodyPart);
    const payload = JSON.parse(new TextDecoder().decode(jsonBytes));
    if (!payload || typeof payload !== "object") return null;
    if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) <= Date.now()) return null;
    return payload;
  } catch (error) {
    return null;
  }
};
