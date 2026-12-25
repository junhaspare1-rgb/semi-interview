import { PREMIUM_ANSWERS } from "../_data/premium-answers.js";
import {
  ALLOWED_AUDIO_EXTENSIONS,
  buildDynamicSttPrompt,
  computeTranscriptEditStats,
  signTranscribeTicket,
  transcribeAudioWithFallback,
  verifyTranscribeTicket,
} from "../_lib/openai-stt.js";
import {
  callSupabaseRpc,
  jsonResponse,
  saveAiEvaluationReport,
  verifyUserOrAdmin,
} from "../_lib/supabase-auth.js";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_LENGTH = 6000;
const MAX_EDIT_RATIO = 0.28;
const TICKET_TTL_MS = 30 * 60 * 1000;
const SESSION_TOKEN_TTL_MS = 90 * 60 * 1000;
const MAX_SESSION_SLOTS = 7;
const usedTicketIds = new Map();
const sessionSlotUsage = new Map();

const ALLOWED_EXTENSIONS = ALLOWED_AUDIO_EXTENSIONS;

const pruneUsedTickets = () => {
  const now = Date.now();
  const ticketCutoff = now - 35 * 60 * 1000;
  for (const [tid, ts] of usedTicketIds.entries()) {
    if (ts < ticketCutoff) {
      usedTicketIds.delete(tid);
    }
  }
  const sessionCutoff = now - 95 * 60 * 1000;
  for (const [sid, entry] of sessionSlotUsage.entries()) {
    if (!entry || entry.createdAt < sessionCutoff) {
      sessionSlotUsage.delete(sid);
    }
  }
};

const ticketSecretForEnv = (env, apiKey) =>
  `${apiKey}::${String(env.SUPABASE_SERVICE_ROLE_KEY || env.AI_ADMIN_KEY || "banmyeonppu")}`;

const cleanText = (value, maxLength = MAX_TEXT_LENGTH) =>
  String(value || "")
    .trim()
    .slice(0, maxLength);

const compactText = (value, maxLength = 260) =>
  cleanText(value, maxLength)
    .replace(/\s+/g, " ")
    .trim();

const parseKeywords = (value) => {
  try {
    const parsed = JSON.parse(String(value || "[]"));
    return Array.isArray(parsed) ? parsed.map((item) => cleanText(item, 80)).filter(Boolean).slice(0, 20) : [];
  } catch (error) {
    return [];
  }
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

const computeSpeechMetrics = (transcript, rawDurationSeconds) => {
  const parsedDuration = Number(rawDurationSeconds);
  const hasDuration = Number.isFinite(parsedDuration) && parsedDuration > 0 && parsedDuration <= 1800;
  const durationSeconds = hasDuration ? Math.round(parsedDuration) : null;

  let durationLabel = "시간 미측정";
  let durationTone = "muted";
  if (durationSeconds !== null) {
    if (durationSeconds < 25) {
      durationLabel = `${durationSeconds}초 · 다소 짧음`;
      durationTone = "warn";
    } else if (durationSeconds <= 95) {
      durationLabel = `${durationSeconds}초 · 적정`;
      durationTone = "good";
    } else {
      durationLabel = `${durationSeconds}초 · 다소 김`;
      durationTone = "warn";
    }
  }

  const normalizedChars = String(transcript || "").replace(/\s+/g, "").length;
  let charsPerMin = null;
  let paceLabel = "보통";
  let paceTone = "muted";
  if (durationSeconds !== null && durationSeconds >= 8 && normalizedChars > 0) {
    charsPerMin = Math.round((normalizedChars / durationSeconds) * 60);
    if (charsPerMin < 210) {
      paceLabel = `분당 ${charsPerMin}자 · 느림`;
      paceTone = "warn";
    } else if (charsPerMin <= 380) {
      paceLabel = `분당 ${charsPerMin}자 · 적정`;
      paceTone = "good";
    } else {
      paceLabel = `분당 ${charsPerMin}자 · 빠름`;
      paceTone = "warn";
    }
  }

  const fillerRegex = /(?:^|[\s,.!?])(?:어+|음+|으음+|그+|약간|좀|막|이제|사실은|그냥|뭐랄까)(?=[\s,.!?…~]|$)/g;
  const fillerMatches = String(transcript || "").match(fillerRegex) || [];
  const fillerCount = fillerMatches.length;

  return {
    durationSeconds,
    durationLabel,
    durationTone,
    charsPerMin,
    paceLabel,
    paceTone,
    fillerCount,
    fillerLabel: fillerCount === 0 ? "습관어 0회" : `습관어 ${fillerCount}회`,
    fillerTone: fillerCount <= 2 ? "good" : fillerCount <= 5 ? "muted" : "warn",
  };
};

const COMMON_STYLE_GUIDE = `
작성 말투 규칙 (중요):
- "전반적으로 우수합니다", "아주 훌륭한 답변입니다", "학습 참고용이며", "AI가 분석한 결과" 같은 상투적이고 기계적인 표현을 절대 쓰지 마세요.
- 반도체 현업 선배 엔지니어가 커피 한 잔 사주며 실제 면접 피드백 해주듯, 담백하고 직설적이면서 실전에 바로 쓰이는 한국어로 작성하세요.
- 빈말 칭찬 대신 "어디가 왜 감점되는지", "어떤 문장을 어떻게 바꿔 말하면 되는지"를 콕 짚어주세요.
- 모범 답안을 그대로 베끼라고 하지 말고, 지원자가 방금 말한 내용과 말투를 최대한 살리면서 빠진 논리와 키워드만 채워주세요.
`.trim();

const ROLE_PROMPTS = {
  process: {
    label: "공정기술/양산기술",
    sttPrompt: `
이 음성은 한국어로 진행되는 반도체 공정기술/양산기술 모의면접 답변입니다.
반도체 용어와 약어를 그대로 보존해 전사하세요.
자주 등장하는 용어: 포토, 노광, PR, 레지스트, DOF, Depth of Focus, CD, Overlay, Etch, 식각, 증착, Deposition, CVD, PVD, ALD, CMP, 이온주입, Implant, Anneal, 수율, Yield, 불량, Lot, Wafer, Chamber, Recipe, SPC, FDC, DOE, 균일도, 선택비, 플라즈마, RF Power, ESC, PM.
들리지 않는 부분은 억지로 추측하지 말고 자연스럽게 생략하세요.
`.trim(),
    graderPrompt: `
당신은 삼성전자·SK하이닉스 공정기술/양산기술 8년차 현직 면접관입니다.
지원자의 실제 발화 전사문을 읽고 냉정하고 실질적인 면접 피드백을 주세요.

평가 기준 (총 100점):
- 기술 정확성 35점 (공정 원리, 변수, 트레이드오프 정확도)
- 질문 대응성/답변 구조 25점 (첫 1~2문장 두괄식 결론, 원인-결과 전개)
- 실무 문제해결 관점 20점 (수율, 불량, 재현성, 공정 데이터/SPC/FDC/DOE 관점)
- 표현 명확성 10점 (간결하고 귀에 잘 들어오는 구어체)
- 키워드 커버리지 10점 (핵심 공정 용어 활용)

세부 필드 지침:
- verdictLevel: 85점 이상 "합격 안정권", 70~84점 "꼬리질문 주의", 69점 이하 "핵심 보강 필요"
- interviewerOneLiner: 면접관이 속으로 내릴 솔직한 한 줄 평가 (40~90자)
- firstImpressionPass: 첫 1~2문장 안에 핵심 결론/정의가 나왔으면 true, 빙빙 돌렸으면 false
- sentenceReviews: 전사문에서 실제로 잘 말한 표현(good)과 고쳐야 할 표현(improve) 2~4개를 그대로 인용(quote)해 1줄 코멘트
- coveredKeywords / missedKeywords: 실제 발화에서 언급한 핵심 용어 vs 놓친 필수 용어
- rewritten40s: 지원자 말투를 살려 40초 안에 두괄식으로 말할 수 있게 다듬은 실전 대본
- followUpQuestions: 방금 답변의 빈틈을 파고드는 현실적인 압박 꼬리질문 정확히 2개 (질문 + 면접관 의도 + 방어 포인트)
- caution: 면접장 실전에서 조심할 1줄 조언

${COMMON_STYLE_GUIDE}
`.trim(),
  },
  "package-test": {
    label: "Package & Test",
    sttPrompt: `
이 음성은 한국어로 진행되는 반도체 Package & Test(후공정/패키징/테스트) 모의면접 답변입니다.
반도체 후공정 용어와 약어를 그대로 보존해 전사하세요.
자주 등장하는 용어: HBM, TSV, Micro Bump, Underfill, RDL, Fan-Out, Wafer Level Package, WLP, CoWoS, Interposer, Wire Bonding, Flip Chip, EMC, Molding, Warpage, EDS, ATE, Probe Card, FT, Burn-In, Reliability, 신뢰성, HTOL, TC, THB, Reflow, Delamination, Void.
들리지 않는 부분은 억지로 추측하지 말고 자연스럽게 생략하세요.
`.trim(),
    graderPrompt: `
당신은 반도체 Package & Test(후공정·패키징·테스트) 8년차 현직 면접관입니다.
지원자의 실제 발화 전사문을 읽고 냉정하고 실질적인 면접 피드백을 주세요.

평가 기준 (총 100점):
- 기술 정확성 35점 (패키징 구조, 테스트 원리, 소재/공정 특성 정확도)
- 질문 대응성/답변 구조 25점 (첫 1~2문장 두괄식 결론, 논리적 전개)
- 실무 문제해결 관점 20점 (신뢰성, 불량 해석, Warpage/Void/열관리, 수율/테스트 비용 관점)
- 표현 명확성 10점 (간결하고 귀에 잘 들어오는 구어체)
- 키워드 커버리지 10점 (핵심 패키징/테스트 용어 활용)

세부 필드 지침:
- verdictLevel: 85점 이상 "합격 안정권", 70~84점 "꼬리질문 주의", 69점 이하 "핵심 보강 필요"
- interviewerOneLiner: 면접관이 속으로 내릴 솔직한 한 줄 평가 (40~90자)
- firstImpressionPass: 첫 1~2문장 안에 핵심 결론이 나왔으면 true, 그렇지 않으면 false
- sentenceReviews: 전사문에서 실제로 잘 말한 표현(good)과 고쳐야 할 표현(improve) 2~4개를 그대로 인용(quote)해 1줄 코멘트
- coveredKeywords / missedKeywords: 실제 발화에서 언급한 핵심 용어 vs 놓친 필수 용어
- rewritten40s: 지원자 말투를 살려 40초 안에 두괄식으로 말할 수 있게 다듬은 실전 대본
- followUpQuestions: 방금 답변의 빈틈을 파고드는 현실적인 압박 꼬리질문 정확히 2개 (질문 + 면접관 의도 + 방어 포인트)
- caution: 면접장 실전에서 조심할 1줄 조언

${COMMON_STYLE_GUIDE}
`.trim(),
  },
  device: {
    label: "소자 (Device)",
    sttPrompt: `
이 음성은 한국어로 진행되는 반도체 소자(Device) 직무 모의면접 답변입니다.
반도체 물성 및 소자 용어와 약어를 그대로 보존해 전사하세요.
자주 등장하는 용어: MOSFET, Vth, 문턱전압, DIBL, SCE, Short Channel Effect, Subthreshold Swing, SS, FinFET, GAA, Nanosheet, DRAM, NAND, 1T1C, V-NAND, BTI, NBTI, PBTI, HCI, TDDB, Bandgap, Mobility, 이동도, High-k, Metal Gate, Work Function, 일함수, Channel, Depletion, Inversion, 누설전류, GIDL.
들리지 않는 부분은 억지로 추측하지 말고 자연스럽게 생략하세요.
`.trim(),
    graderPrompt: `
당신은 반도체 소자(Device) 8년차 현직 면접관입니다.
지원자의 실제 발화 전사문을 읽고 냉정하고 실질적인 면접 피드백을 주세요.

평가 기준 (총 100점):
- 기술 정확성 35점 (반도체 물성, 에너지 밴드, 소자 동작 메커니즘 정확도)
- 질문 대응성/답변 구조 25점 (첫 1~2문장 두괄식 결론, 원인-결과 논리 전개)
- 실무 문제해결 관점 20점 (스케일링 한계, 신뢰성 열화, 특성-공정 연계 및 트레이드오프)
- 표현 명확성 10점 (간결하고 귀에 잘 들어오는 구어체)
- 키워드 커버리지 10점 (핵심 소자/물성 용어 활용)

세부 필드 지침:
- verdictLevel: 85점 이상 "합격 안정권", 70~84점 "꼬리질문 주의", 69점 이하 "핵심 보강 필요"
- interviewerOneLiner: 면접관이 속으로 내릴 솔직한 한 줄 평가 (40~90자)
- firstImpressionPass: 첫 1~2문장 안에 핵심 원리/결론이 나왔으면 true, 그렇지 않으면 false
- sentenceReviews: 전사문에서 실제로 잘 말한 표현(good)과 고쳐야 할 표현(improve) 2~4개를 그대로 인용(quote)해 1줄 코멘트
- coveredKeywords / missedKeywords: 실제 발화에서 언급한 핵심 용어 vs 놓친 필수 용어
- rewritten40s: 지원자 말투를 살려 40초 안에 두괄식으로 말할 수 있게 다듬은 실전 대본
- followUpQuestions: 방금 답변의 빈틈을 파고드는 현실적인 압박 꼬리질문 정확히 2개 (질문 + 면접관 의도 + 방어 포인트)
- caution: 면접장 실전에서 조심할 1줄 조언

${COMMON_STYLE_GUIDE}
`.trim(),
  },
  personality: {
    label: "인성 면접",
    sttPrompt: `
이 음성은 한국어로 진행되는 반도체 직무 인성 면접 답변입니다.
지원자의 경험, 협업, 갈등 해결, 지원동기, 직무 적합성, 프로젝트 관련 단어와 수치를 자연스럽고 정확하게 전사하세요.
들리지 않는 부분은 억지로 추측하지 말고 자연스럽게 생략하세요.
`.trim(),
    graderPrompt: `
당신은 반도체 대기업의 인성·컬처핏 면접관입니다.
지원자의 실제 발화 전사문을 읽고 냉정하고 실질적인 면접 피드백을 주세요.

평가 기준 (총 100점, 기존 항목 키에 맞춰 매핑):
- 기술 정확성(35점): 직무 적합성 및 답변의 진정성·일관성
- 질문 대응성/답변 구조(25점): STAR 구조(상황-과제-행동-결과)와 두괄식 명확성
- 실무 문제해결 관점(20점): 협업·갈등 해결·주도적 행동과 구체적 결과/배운 점
- 표현 명확성(10점): 간결하고 설득력 있는 전달력
- 키워드 커버리지(10점): 직무 핵심 역량·가치관 키워드 연결

세부 필드 지침:
- verdictLevel: 85점 이상 "합격 안정권", 70~84점 "꼬리질문 주의", 69점 이하 "핵심 보강 필요"
- interviewerOneLiner: 면접관이 속으로 내릴 솔직한 한 줄 평가 (40~90자)
- firstImpressionPass: 첫 1~2문장 안에 핵심 결론이나 본인 역할이 나왔으면 true, 그렇지 않으면 false
- sentenceReviews: 전사문에서 설득력 있는 표현(good)과 추상적/근거 부족 표현(improve) 2~4개를 그대로 인용(quote)해 1줄 코멘트
- coveredKeywords / missedKeywords: 잘 드러난 역량 키워드 vs 보강할 역량/근거 키워드
- rewritten40s: 지원자 경험을 살려 40초 안에 핵심이 꽂히게 다듬은 실전 대본
- followUpQuestions: 방금 경험을 검증하기 위한 현실적인 압박 꼬리질문 정확히 2개 (질문 + 면접관 의도 + 방어 포인트)
- caution: 면접장 실전에서 조심할 1줄 조언

${COMMON_STYLE_GUIDE}
`.trim(),
  },
};

const normalizeRoleId = (rawRoleId) => {
  const value = String(rawRoleId || "").trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(ROLE_PROMPTS, value)) return value;
  return "process";
};

const readOpenAiError = async (response, fallbackMessage) => {
  const responseText = await response.text().catch(() => "");

  try {
    const payload = responseText ? JSON.parse(responseText) : {};
    return payload.error?.message || payload.message || `${fallbackMessage} (HTTP ${response.status})`;
  } catch (error) {
    const excerpt = compactText(responseText);
    if (!excerpt) {
      return `${fallbackMessage} (HTTP ${response.status})`;
    }
    if (excerpt.startsWith("<!DOCTYPE html") || excerpt.startsWith("<html")) {
      return `${fallbackMessage} (HTTP ${response.status}). 일시적인 서버 응답 오류가 발생했습니다.`;
    }
    return `${fallbackMessage} (HTTP ${response.status}): ${excerpt}`;
  }
};

const evaluationSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    transcript: { type: "string" },
    totalScore: { type: "number", minimum: 0, maximum: 100 },
    verdictLevel: {
      type: "string",
      enum: ["합격 안정권", "꼬리질문 주의", "핵심 보강 필요"],
    },
    interviewerOneLiner: { type: "string" },
    firstImpressionPass: { type: "boolean" },
    firstImpressionComment: { type: "string" },
    rubric: {
      type: "object",
      additionalProperties: false,
      properties: {
        technicalAccuracy: {
          type: "object",
          additionalProperties: false,
          properties: {
            score: { type: "number", minimum: 0, maximum: 35 },
            maxScore: { type: "number" },
            comment: { type: "string" },
          },
          required: ["score", "maxScore", "comment"],
        },
        structure: {
          type: "object",
          additionalProperties: false,
          properties: {
            score: { type: "number", minimum: 0, maximum: 25 },
            maxScore: { type: "number" },
            comment: { type: "string" },
          },
          required: ["score", "maxScore", "comment"],
        },
        problemSolving: {
          type: "object",
          additionalProperties: false,
          properties: {
            score: { type: "number", minimum: 0, maximum: 20 },
            maxScore: { type: "number" },
            comment: { type: "string" },
          },
          required: ["score", "maxScore", "comment"],
        },
        clarity: {
          type: "object",
          additionalProperties: false,
          properties: {
            score: { type: "number", minimum: 0, maximum: 10 },
            maxScore: { type: "number" },
            comment: { type: "string" },
          },
          required: ["score", "maxScore", "comment"],
        },
        keywordCoverage: {
          type: "object",
          additionalProperties: false,
          properties: {
            score: { type: "number", minimum: 0, maximum: 10 },
            maxScore: { type: "number" },
            comment: { type: "string" },
          },
          required: ["score", "maxScore", "comment"],
        },
      },
      required: ["technicalAccuracy", "structure", "problemSolving", "clarity", "keywordCoverage"],
    },
    strengths: {
      type: "array",
      items: { type: "string" },
    },
    improvements: {
      type: "array",
      items: { type: "string" },
    },
    coveredKeywords: {
      type: "array",
      items: { type: "string" },
    },
    missedKeywords: {
      type: "array",
      items: { type: "string" },
    },
    sentenceReviews: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          quote: { type: "string" },
          tone: { type: "string", enum: ["good", "improve"] },
          comment: { type: "string" },
        },
        required: ["quote", "tone", "comment"],
      },
    },
    rewritten40s: { type: "string" },
    followUpQuestions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          question: { type: "string" },
          intent: { type: "string" },
          defenseTip: { type: "string" },
        },
        required: ["question", "intent", "defenseTip"],
      },
    },
    suggestedAnswer: { type: "string" },
    caution: { type: "string" },
  },
  required: [
    "transcript",
    "totalScore",
    "verdictLevel",
    "interviewerOneLiner",
    "firstImpressionPass",
    "firstImpressionComment",
    "rubric",
    "strengths",
    "improvements",
    "coveredKeywords",
    "missedKeywords",
    "sentenceReviews",
    "rewritten40s",
    "followUpQuestions",
    "suggestedAnswer",
    "caution",
  ],
};

const extractResponseText = (payload) => {
  if (typeof payload.output_text === "string") return payload.output_text;

  const textParts = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === "string") {
        textParts.push(content.text);
      }
    }
  }
  return textParts.join("\n").trim();
};

const transcribeAudio = async ({ apiKey, model, audio, ext, sttPrompt }) => {
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : "webm";
  const body = new FormData();
  body.append("file", audio, `answer.${safeExt}`);
  body.append("model", model);
  body.append("response_format", "json");
  body.append("language", "ko");
  body.append("temperature", "0");

  if (!model.includes("diarize") && sttPrompt) {
    body.append("prompt", sttPrompt);
  }

  if (model.startsWith("gpt-4o")) {
    body.append("chunking_strategy", "auto");
  }

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body,
  });

  if (!response.ok) {
    throw new Error(await readOpenAiError(response, "음성 전사 요청에 실패했습니다."));
  }

  const payload = await response.json().catch(() => ({}));
  return cleanText(payload.text, MAX_TEXT_LENGTH);
};

const SCORE_MODEL_FALLBACKS = ["gpt-5.4-mini", "gpt-5.4", "gpt-4.1-mini", "gpt-4o-mini"];

const isModelUnavailableError = (status, message) => {
  if (status !== 400 && status !== 404) return false;
  const lower = String(message || "").toLowerCase();
  return (
    lower.includes("deprecated") ||
    lower.includes("does not exist") ||
    lower.includes("model_not_found") ||
    lower.includes("not found") ||
    lower.includes("not_found") ||
    lower.includes("unsupported model")
  );
};

const analyzeAnswer = async ({
  apiKey,
  model,
  graderPrompt,
  transcript,
  question,
  modelAnswer,
  keywords,
  category,
  difficulty,
  speechMetrics,
}) => {
  const candidates = Array.from(
    new Set([String(model || "").trim(), ...SCORE_MODEL_FALLBACKS].filter(Boolean)),
  );
  let lastError = null;

  for (let idx = 0; idx < candidates.length; idx += 1) {
    const candidateModel = candidates[idx];
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: candidateModel,
        input: [
          {
            role: "system",
            content: graderPrompt,
          },
          {
            role: "user",
            content: JSON.stringify({
              question,
              category,
              difficulty,
              expectedKeywords: keywords,
              modelAnswer,
              transcript,
              durationSeconds: speechMetrics?.durationSeconds,
            }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "interview_answer_evaluation",
            strict: true,
            schema: evaluationSchema,
          },
        },
      }),
    });

    if (!response.ok) {
      const errMessage = await readOpenAiError(response, "답변 분석 요청에 실패했습니다.");
      lastError = new Error(errMessage);
      if (idx < candidates.length - 1 && isModelUnavailableError(response.status, errMessage)) {
        continue;
      }
      throw lastError;
    }

    const payload = await response.json().catch(() => ({}));
    const outputText = extractResponseText(payload);
    if (!outputText) {
      throw new Error("분석 결과가 비어 있습니다.");
    }

    const evaluation = JSON.parse(outputText);
    return {
      evaluation: {
        ...evaluation,
        transcript,
      },
      modelUsed: candidateModel,
    };
  }

  throw lastError || new Error("답변 분석 요청에 실패했습니다.");
};

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestPost = async ({ request, env }) => {
  const apiKey = String(env.OPENAI_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, message: "채점 서버 설정(OPENAI_API_KEY)이 필요합니다." }, 503);
  }

  const auth = await verifyUserOrAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  const contentType = String(request.headers.get("Content-Type") || "").toLowerCase();
  const isJsonRequest = contentType.includes("application/json");
  const preferredSttModel = String(env.AI_STT_MODEL || "gpt-transcribe").trim();
  const preferredScoreModel = String(env.AI_SCORE_MODEL || "gpt-5.4-mini").trim() || "gpt-5.4-mini";
  const ticketSecret = ticketSecretForEnv(env, apiKey);
  const actorUid = auth.user?.id || "admin";

  const refundCreditSafely = async (targetUserId, isAdminActor) => {
    if (isAdminActor || !targetUserId) {
      return { refunded: false, remainingAiCredits: null };
    }
    try {
      const refunded = await callSupabaseRpc(
        "refund_ai_credit_for_user",
        { p_user_id: targetUserId, p_amount: 1 },
        env,
      );
      if (refunded?.ok && Number.isFinite(Number(refunded.remaining_credits))) {
        return { refunded: true, remainingAiCredits: Number(refunded.remaining_credits) };
      }
    } catch (refundErr) {
      console.warn("refund_ai_credit_for_user failed:", refundErr?.message || refundErr);
    }
    return { refunded: false, remainingAiCredits: null };
  };

  // Stage 2: Score a user-reviewed transcript using a signed one-time ticket.
  if (isJsonRequest) {
    let body;
    try {
      body = await request.json();
    } catch (error) {
      return jsonResponse({ ok: false, message: "올바른 JSON 요청이 아닙니다." }, 400);
    }

    const action = cleanText(body?.action || "score", 30);
    if (action !== "score") {
      return jsonResponse({ ok: false, message: "지원하지 않는 요청 action입니다." }, 400);
    }

    pruneUsedTickets();
    const ticket = await verifyTranscribeTicket(body?.transcribeToken, ticketSecret);
    if (!ticket || !ticket.tid) {
      return jsonResponse(
        { ok: false, code: "INVALID_TICKET", message: "전사 검증 정보가 만료되었거나 올바르지 않습니다. 다시 녹음해 주세요." },
        400,
      );
    }
    if (ticket.uid !== actorUid && !(auth.isAdmin && ticket.isAdmin)) {
      return jsonResponse({ ok: false, message: "본인의 전사 결과만 채점할 수 있습니다." }, 403);
    }
    if (usedTicketIds.has(ticket.tid)) {
      return jsonResponse({ ok: false, code: "TICKET_USED", message: "이미 채점이 완료된 답변입니다." }, 409);
    }

    const editedTranscript = cleanText(body?.transcript, MAX_TEXT_LENGTH);
    const editStats = computeTranscriptEditStats(ticket.origTranscript, editedTranscript, MAX_EDIT_RATIO);
    if (!editStats.allowed) {
      return jsonResponse(
        {
          ok: false,
          code: "EDIT_LIMIT_EXCEEDED",
          editRatio: editStats.editRatio,
          similarity: editStats.similarity,
          message: `오타 교정 허용 범위(원문 대비 ${Math.round(MAX_EDIT_RATIO * 100)}%)를 초과했습니다. 원래 말씀하신 내용에서 잘못 인식된 전문용어 위주로만 수정해 주세요.`,
        },
        400,
      );
    }

    usedTicketIds.set(ticket.tid, Date.now());

    const roleId = normalizeRoleId(ticket.roleId);
    const questionId = cleanText(ticket.questionId, 80);
    const rolePrompt = ROLE_PROMPTS[roleId] || ROLE_PROMPTS.process;
    const premiumKey = questionId ? `${roleId}:${questionId}` : "";
    const authoritative = premiumKey && PREMIUM_ANSWERS ? PREMIUM_ANSWERS[premiumKey] : null;
    const modelAnswer = cleanText(
      authoritative?.answer || authoritative?.recommendedAnswer || authoritative?.shortAnswer || body?.modelAnswer || "",
      MAX_TEXT_LENGTH,
    );
    const authoritativeKeywords = Array.isArray(authoritative?.keywords)
      ? authoritative.keywords.map((item) => cleanText(item, 80)).filter(Boolean).slice(0, 20)
      : [];
    const clientKeywords = Array.isArray(body?.keywords)
      ? body.keywords.map((item) => cleanText(item, 80)).filter(Boolean).slice(0, 20)
      : [];
    const keywords = authoritativeKeywords.length > 0 ? authoritativeKeywords : clientKeywords;

    const speechMetrics = computeSpeechMetrics(editedTranscript, ticket.durationSeconds);

    try {
      const { evaluation, modelUsed: scoreModelUsed } = await analyzeAnswer({
        apiKey,
        model: preferredScoreModel,
        graderPrompt: rolePrompt.graderPrompt,
        transcript: editedTranscript,
        question: ticket.question,
        modelAnswer,
        keywords,
        category: ticket.category,
        difficulty: ticket.difficulty,
        speechMetrics,
      });

      const fullEvaluation = {
        ...evaluation,
        status: "scored",
        sessionId: cleanText(ticket.sessionId, 64),
        sessionRole: normalizeRoleId(ticket.sessionRole || roleId),
        sessionStartedAt: cleanText(ticket.sessionStartedAt, 40) || new Date().toISOString(),
        sessionSlot: Number.isInteger(Number(ticket.sessionSlot)) ? Number(ticket.sessionSlot) : 0,
        sessionTotal: Math.min(MAX_SESSION_SLOTS, Math.max(1, Number(ticket.sessionTotal) || 1)),
        sectionLabel: cleanText(ticket.sectionLabel, 40),
        transcript: editedTranscript,
        originalTranscript: ticket.origTranscript,
        transcriptEdited: editStats.editRatio > 0,
        speechMetrics,
        model: {
          stt: ticket.modelStt || preferredSttModel,
          scoring: scoreModelUsed,
        },
      };

      const saved = auth.user?.id
        ? await saveAiEvaluationReport(
            {
              user_id: auth.user.id,
              role_id: roleId,
              question_id: questionId,
              category: ticket.category || "",
              difficulty: ticket.difficulty || "",
              question_text: ticket.question,
              transcript: editedTranscript,
              total_score: Math.round(Number(evaluation.totalScore) || 0),
              evaluation_json: fullEvaluation,
              model_stt: ticket.modelStt || preferredSttModel,
              model_scoring: scoreModelUsed,
            },
            env,
          )
        : null;

      return jsonResponse({
        ok: true,
        isAdmin: Boolean(auth.isAdmin),
        reportId: saved?.id || null,
        evaluation: fullEvaluation,
      });
    } catch (error) {
      usedTicketIds.delete(ticket.tid);
      const isAdminActor = Boolean(ticket.isAdmin || auth.isAdmin);
      const canRefund = !isAdminActor && ticket.creditOwner === true;
      const refundResult = canRefund
        ? await refundCreditSafely(auth.user?.id, false)
        : { refunded: false, remainingAiCredits: null };
      const baseMessage = isAdminActor
        ? (error?.message || "답변 분석 중 오류가 발생했습니다.")
        : "일시적인 AI 분석 오류로 채점을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.";
      return jsonResponse(
        {
          ok: false,
          refunded: refundResult.refunded,
          remainingAiCredits: refundResult.remainingAiCredits,
          message: `${baseMessage}${refundResult.refunded ? " (차감된 응시권은 자동 복구되었습니다.)" : ""}`,
        },
        500,
      );
    }
  }

  let formData;
  try {
    formData = await request.formData();
  } catch (error) {
    return jsonResponse({ ok: false, message: "multipart/form-data 또는 JSON 요청만 지원합니다." }, 400);
  }

  const action = cleanText(formData.get("action"), 30) || "full";
  const audio = formData.get("audio");
  if (!isUploadedFile(audio) || audio.size <= 0) {
    return jsonResponse({ ok: false, message: "녹음된 음성 파일이 필요합니다." }, 400);
  }

  if (audio.size > MAX_AUDIO_BYTES) {
    return jsonResponse({ ok: false, message: "음성 파일은 25MB 이하만 지원합니다." }, 413);
  }

  const audioExt = detectAudioExtension(audio);
  if (!audioExt) {
    return jsonResponse({ ok: false, message: "지원하는 음성 형식은 webm, mp4, m4a, ogg, wav입니다." }, 400);
  }

  const roleId = normalizeRoleId(formData.get("roleId"));
  const questionId = cleanText(formData.get("questionId"), 80);
  const rolePrompt = ROLE_PROMPTS[roleId] || ROLE_PROMPTS.process;

  const premiumKey = questionId ? `${roleId}:${questionId}` : "";
  const authoritative = premiumKey && PREMIUM_ANSWERS ? PREMIUM_ANSWERS[premiumKey] : null;

  const question = cleanText(formData.get("question") || authoritative?.question || "", 1200);
  if (!question) {
    return jsonResponse({ ok: false, message: "질문 정보가 필요합니다." }, 400);
  }

  const clientModelAnswer = cleanText(formData.get("modelAnswer"), MAX_TEXT_LENGTH);
  const authoritativeAnswer = cleanText(
    authoritative?.answer || authoritative?.recommendedAnswer || authoritative?.shortAnswer || "",
    MAX_TEXT_LENGTH,
  );
  const modelAnswer = authoritativeAnswer || clientModelAnswer;

  const clientKeywords = parseKeywords(formData.get("keywords"));
  const authoritativeKeywords = Array.isArray(authoritative?.keywords)
    ? authoritative.keywords.map((item) => cleanText(item, 80)).filter(Boolean).slice(0, 20)
    : [];
  const mergedKeywords = Array.from(new Set([...authoritativeKeywords, ...clientKeywords])).slice(0, 25);
  const keywords = authoritativeKeywords.length > 0 ? authoritativeKeywords : clientKeywords;

  const category = cleanText(formData.get("category"), 120);
  const difficulty = cleanText(formData.get("difficulty"), 60);
  const rawDurationSeconds = formData.get("durationSeconds");

  const rawSessionId = cleanText(formData.get("sessionId"), 64);
  const rawSessionRole = normalizeRoleId(formData.get("sessionRole") || roleId);
  const rawSessionStartedAt = cleanText(formData.get("sessionStartedAt"), 40);
  const rawSectionLabel = cleanText(formData.get("sectionLabel"), 40);
  const rawSessionSlot = formData.get("sessionSlot");
  const parsedSlot = rawSessionSlot === null || rawSessionSlot === "" ? 0 : Number(rawSessionSlot);
  const slotIndex = Number.isInteger(parsedSlot) && parsedSlot >= 0 && parsedSlot < MAX_SESSION_SLOTS ? parsedSlot : 0;
  const parsedMaxSlots = Number(formData.get("maxSessionSlots"));
  const rawMaxSlots = Number.isFinite(parsedMaxSlots)
    ? Math.min(MAX_SESSION_SLOTS, Math.max(1, Math.floor(parsedMaxSlots)))
    : MAX_SESSION_SLOTS;
  const parsedSessionTotal = Number(formData.get("sessionTotal"));
  const incomingSessionToken = cleanText(formData.get("sessionCreditToken"), 2000);

  const dynamicSttPrompt = buildDynamicSttPrompt({
    roleId,
    question,
    category,
    keywords: mergedKeywords,
  });

  pruneUsedTickets();

  let remainingAiCredits = null;
  let consumedCreditOnThisRequest = false;
  let activeSessionId = "";
  let activeSessionToken = "";
  let activeSessionMaxSlots = rawMaxSlots;

  if (incomingSessionToken) {
    const sessionPayload = await verifyTranscribeTicket(incomingSessionToken, ticketSecret);
    if (
      sessionPayload &&
      sessionPayload.kind === "session_credit" &&
      sessionPayload.sid &&
      Number(sessionPayload.exp) > Date.now() &&
      (sessionPayload.uid === actorUid || (auth.isAdmin && sessionPayload.isAdmin))
    ) {
      const tokenMaxSlots = Math.min(MAX_SESSION_SLOTS, Math.max(1, Number(sessionPayload.maxSlots) || MAX_SESSION_SLOTS));
      if (slotIndex >= tokenMaxSlots) {
        return jsonResponse(
          {
            ok: false,
            code: "INSUFFICIENT_CREDITS",
            message: "이 응시권 세션의 허용 문항 수를 초과했습니다. 새 면접을 시작해 주세요.",
          },
          402,
        );
      }

      let usage = sessionSlotUsage.get(sessionPayload.sid);
      if (!usage) {
        usage = { createdAt: Date.now(), slots: new Map() };
        sessionSlotUsage.set(sessionPayload.sid, usage);
      }
      const prevCount = usage.slots.get(slotIndex) || 0;
      const isNewSlot = prevCount === 0;
      if ((isNewSlot && usage.slots.size >= tokenMaxSlots) || prevCount >= 3) {
        return jsonResponse(
          {
            ok: false,
            code: "INSUFFICIENT_CREDITS",
            message: "이 응시권 세션의 허용 문항 수를 초과했습니다. 새 면접을 시작해 주세요.",
          },
          402,
        );
      }
      usage.slots.set(slotIndex, prevCount + 1);
      activeSessionId = sessionPayload.sid;
      activeSessionToken = incomingSessionToken;
      activeSessionMaxSlots = tokenMaxSlots;
    }
  }

  if (!activeSessionToken) {
    if (!auth.isAdmin) {
      let consumeResult;
      try {
        consumeResult = await callSupabaseRpc(
          "consume_ai_credit_for_user",
          { p_user_id: auth.user.id, p_amount: 1 },
          env,
        );
      } catch (error) {
        return jsonResponse(
          { ok: false, message: error?.message || "AI 면접 응시권 확인 중 오류가 발생했습니다." },
          503,
        );
      }

      if (!consumeResult?.ok) {
        return jsonResponse(
          {
            ok: false,
            code: "INSUFFICIENT_CREDITS",
            remainingAiCredits: Number(consumeResult?.remaining_credits) || 0,
            message: consumeResult?.message || "남은 AI 면접 응시권이 부족합니다. 멤버십에서 충전해 주세요.",
          },
          402,
        );
      }

      consumedCreditOnThisRequest = true;
      remainingAiCredits = Number(consumeResult.remaining_credits) || 0;
    }

    activeSessionId = /^[-a-zA-Z0-9_]{8,64}$/.test(rawSessionId) ? rawSessionId : crypto.randomUUID();
    activeSessionMaxSlots = rawMaxSlots;
    const usage = { createdAt: Date.now(), slots: new Map([[slotIndex, 1]]) };
    sessionSlotUsage.set(activeSessionId, usage);
    activeSessionToken = await signTranscribeTicket(
      {
        kind: "session_credit",
        sid: activeSessionId,
        uid: actorUid,
        isAdmin: Boolean(auth.isAdmin),
        maxSlots: activeSessionMaxSlots,
        exp: Date.now() + SESSION_TOKEN_TTL_MS,
      },
      ticketSecret,
    );
  }

  const releaseSessionOnFailure = async () => {
    if (consumedCreditOnThisRequest && activeSessionId) {
      sessionSlotUsage.delete(activeSessionId);
      activeSessionToken = "";
      return refundCreditSafely(auth.user?.id, Boolean(auth.isAdmin));
    }
    return { refunded: false, remainingAiCredits: null };
  };

  try {
    const { transcript, modelUsed: sttModelUsed } = await transcribeAudioWithFallback({
      apiKey,
      preferredModel: preferredSttModel,
      audio,
      fileName: `answer.${audioExt}`,
      sttPrompt: dynamicSttPrompt,
    });

    if (!transcript) {
      const refundResult = await releaseSessionOnFailure();
      return jsonResponse(
        {
          ok: false,
          code: "EMPTY_TRANSCRIPT",
          refunded: refundResult.refunded,
          remainingAiCredits: refundResult.remainingAiCredits ?? remainingAiCredits,
          message: `목소리가 인식되지 않았습니다. 마이크 입력을 확인하고 다시 말해 보세요.${refundResult.refunded ? " (응시권은 자동 복구되었습니다.)" : ""}`,
        },
        422,
      );
    }

    const speechMetrics = computeSpeechMetrics(transcript, rawDurationSeconds);

    const resolvedSessionTotal = Math.min(
      MAX_SESSION_SLOTS,
      Math.max(1, Number.isFinite(parsedSessionTotal) && parsedSessionTotal > 0 ? Math.floor(parsedSessionTotal) : (activeSessionMaxSlots || 1)),
    );
    const resolvedSessionStartedAt = rawSessionStartedAt || new Date().toISOString();

    // Stage 1: Return transcript + signed ticket so user can verify/fix technical terms before scoring.
    if (action === "transcribe") {
      const transcribeToken = await signTranscribeTicket(
        {
          tid: crypto.randomUUID(),
          uid: actorUid,
          isAdmin: Boolean(auth.isAdmin),
          creditOwner: Boolean(consumedCreditOnThisRequest && activeSessionMaxSlots === 1),
          sessionId: activeSessionId,
          sessionSlot: slotIndex,
          sessionRole: rawSessionRole,
          sessionStartedAt: resolvedSessionStartedAt,
          sessionTotal: resolvedSessionTotal,
          sectionLabel: rawSectionLabel,
          roleId,
          questionId,
          question,
          category,
          difficulty,
          origTranscript: transcript,
          modelStt: sttModelUsed,
          durationSeconds: speechMetrics.durationSeconds,
          exp: Date.now() + TICKET_TTL_MS,
        },
        ticketSecret,
      );

      return jsonResponse({
        ok: true,
        stage: "transcribed",
        isAdmin: Boolean(auth.isAdmin),
        transcript,
        modelStt: sttModelUsed,
        speechMetrics,
        transcribeToken,
        sessionCreditToken: activeSessionToken,
        remainingAiCredits,
        maxEditRatio: MAX_EDIT_RATIO,
      });
    }

    // Legacy single-pass fallback (action === "full").
    const { evaluation, modelUsed: scoreModelUsed } = await analyzeAnswer({
      apiKey,
      model: preferredScoreModel,
      graderPrompt: rolePrompt.graderPrompt,
      transcript,
      question,
      modelAnswer,
      keywords,
      category,
      difficulty,
      speechMetrics,
    });

    const fullEvaluation = {
      ...evaluation,
      status: "scored",
      sessionId: activeSessionId,
      sessionRole: rawSessionRole,
      sessionStartedAt: resolvedSessionStartedAt,
      sessionSlot: slotIndex,
      sessionTotal: resolvedSessionTotal,
      sectionLabel: rawSectionLabel,
      speechMetrics,
      model: {
        stt: sttModelUsed,
        scoring: scoreModelUsed,
      },
    };

    const saved = auth.user?.id
      ? await saveAiEvaluationReport(
          {
            user_id: auth.user.id,
            role_id: roleId,
            question_id: questionId,
            category,
            difficulty,
            question_text: question,
            transcript,
            total_score: Math.round(Number(evaluation.totalScore) || 0),
            evaluation_json: fullEvaluation,
            model_stt: sttModelUsed,
            model_scoring: scoreModelUsed,
          },
          env,
        )
      : null;

    return jsonResponse({
      ok: true,
      isAdmin: Boolean(auth.isAdmin),
      remainingAiCredits,
      reportId: saved?.id || null,
      evaluation: fullEvaluation,
    });
  } catch (error) {
    const isAdminActor = Boolean(auth.isAdmin);
    const refundResult = await releaseSessionOnFailure();
    const baseMessage = isAdminActor
      ? (error?.message || "답변 분석 중 오류가 발생했습니다.")
      : "일시적인 AI 분석 오류로 채점을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    return jsonResponse(
      {
        ok: false,
        refunded: refundResult.refunded,
        remainingAiCredits: refundResult.remainingAiCredits ?? remainingAiCredits,
        message: `${baseMessage}${refundResult.refunded ? " (차감된 응시권은 자동 복구되었습니다.)" : ""}`,
      },
      500,
    );
  }
};

export const onRequestGet = () => jsonResponse({ ok: false, message: "POST 요청만 지원합니다." }, 405);
