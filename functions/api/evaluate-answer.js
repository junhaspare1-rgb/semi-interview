import { PREMIUM_ANSWERS } from "../_data/premium-answers.js";
import {
  callSupabaseRpc,
  jsonResponse,
  saveAiEvaluationReport,
  verifySupabaseUser,
} from "../_lib/supabase-auth.js";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_LENGTH = 6000;

const ALLOWED_EXTENSIONS = new Set(["webm", "mp4", "m4a", "ogg", "wav"]);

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
당신은 반도체 공정기술/양산기술 직무 면접관입니다.
지원자의 답변 전사문을 평가해 주세요.

평가 기준 (총 100점):
- 기술 정확성 35점 (공정 원리, 변수, 트레이드오프 정확도)
- 질문 대응성/답변 구조 25점 (두괄식 결론, 논리적 전개)
- 실무 문제해결 관점 20점 (수율, 불량, 재현성, 공정 데이터/SPC/FDC/DOE 관점)
- 표현 명확성 10점 (간결하고 전달력 있는 구어체)
- 키워드 커버리지 10점 (핵심 공정 용어 활용)

반드시 한국어로, 취업준비생이 바로 고칠 수 있는 구체적인 피드백을 작성하세요.
모범 답안을 그대로 베끼라고 하지 말고, 지원자의 답변을 기준으로 부족한 논리와 키워드를 짚어주세요.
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
당신은 반도체 Package & Test(후공정·패키징·테스트) 직무 면접관입니다.
지원자의 답변 전사문을 평가해 주세요.

평가 기준 (총 100점):
- 기술 정확성 35점 (패키징 구조, 테스트 원리, 소재/공정 특성 정확도)
- 질문 대응성/답변 구조 25점 (두괄식 결론, 논리적 전개)
- 실무 문제해결 관점 20점 (신뢰성, 불량 해석, Warpage/Void/열관리, 수율/테스트 비용 관점)
- 표현 명확성 10점 (간결하고 전달력 있는 구어체)
- 키워드 커버리지 10점 (핵심 패키징/테스트 용어 활용)

반드시 한국어로, 취업준비생이 바로 고칠 수 있는 구체적인 피드백을 작성하세요.
모범 답안을 그대로 베끼라고 하지 말고, 지원자의 답변을 기준으로 부족한 논리와 키워드를 짚어주세요.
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
당신은 반도체 소자(Device) 직무 면접관입니다.
지원자의 답변 전사문을 평가해 주세요.

평가 기준 (총 100점):
- 기술 정확성 35점 (반도체 물성, 에너지 밴드, 소자 동작 메커니즘 정확도)
- 질문 대응성/답변 구조 25점 (두괄식 결론, 원인-결과 논리 전개)
- 실무 문제해결 관점 20점 (스케일링 한계, 신뢰성 열화, 특성-공정 연계 및 트레이드오프)
- 표현 명확성 10점 (간결하고 전달력 있는 구어체)
- 키워드 커버리지 10점 (핵심 소자/물성 용어 활용)

반드시 한국어로, 취업준비생이 바로 고칠 수 있는 구체적인 피드백을 작성하세요.
모범 답안을 그대로 베끼라고 하지 말고, 지원자의 답변을 기준으로 부족한 논리와 키워드를 짚어주세요.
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
당신은 반도체 대기업의 인성 및 컬처핏 면접관입니다.
지원자의 답변 전사문을 평가해 주세요.

평가 기준 (총 100점, 기존 항목 키에 맞춰 매핑):
- 기술 정확성(35점): 직무 적합성 및 답변의 진정성·일관성
- 질문 대응성/답변 구조(25점): STAR 구조(상황-과제-행동-결과)와 두괄식 명확성
- 실무 문제해결 관점(20점): 협업·갈등 해결·주도적 행동과 구체적 결과/배운 점
- 표현 명확성(10점): 간결하고 설득력 있는 전달력
- 키워드 커버리지(10점): 직무 핵심 역량·가치관 키워드 연결

반드시 한국어로, 취업준비생이 바로 고칠 수 있는 구체적인 피드백을 작성하세요.
추상적인 칭찬 대신, 지원자의 실제 발화에서 부족한 근거·수치·역할 설명을 콕 집어주세요.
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
      return `${fallbackMessage} (HTTP ${response.status}). AI 제공업체 또는 Cloudflare에서 HTML 오류 페이지를 반환했습니다.`;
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
    missedKeywords: {
      type: "array",
      items: { type: "string" },
    },
    suggestedAnswer: { type: "string" },
    caution: { type: "string" },
  },
  required: [
    "transcript",
    "totalScore",
    "rubric",
    "strengths",
    "improvements",
    "missedKeywords",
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
}) => {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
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
    throw new Error(await readOpenAiError(response, "AI 분석 요청에 실패했습니다."));
  }

  const payload = await response.json().catch(() => ({}));
  const outputText = extractResponseText(payload);
  if (!outputText) {
    throw new Error("AI 분석 결과가 비어 있습니다.");
  }

  const evaluation = JSON.parse(outputText);
  return {
    ...evaluation,
    transcript,
  };
};

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestPost = async ({ request, env }) => {
  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) {
    return jsonResponse({ ok: false, message: "AI 채점 서버 설정(OPENAI_API_KEY)이 필요합니다." }, 503);
  }

  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch (error) {
    return jsonResponse({ ok: false, message: "multipart/form-data 요청만 지원합니다." }, 400);
  }

  const audio = formData.get("audio");
  if (!isUploadedFile(audio) || audio.size <= 0) {
    return jsonResponse({ ok: false, message: "오디오 파일이 필요합니다." }, 400);
  }

  if (audio.size > MAX_AUDIO_BYTES) {
    return jsonResponse({ ok: false, message: "오디오 파일은 25MB 이하만 지원합니다." }, 413);
  }

  const audioExt = detectAudioExtension(audio);
  if (!audioExt) {
    return jsonResponse({ ok: false, message: "지원하는 오디오 형식은 webm, mp4, m4a, ogg, wav입니다." }, 400);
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
  const keywords = authoritativeKeywords.length > 0 ? authoritativeKeywords : clientKeywords;

  const category = cleanText(formData.get("category"), 120);
  const difficulty = cleanText(formData.get("difficulty"), 60);
  const sttModel = "gpt-4o-transcribe";
  const scoreModel = env.AI_SCORE_MODEL || "gpt-5-mini";

  let consumeResult;
  try {
    consumeResult = await callSupabaseRpc(
      "consume_ai_credit_for_user",
      { p_user_id: auth.user.id, p_amount: 1 },
      env,
    );
  } catch (error) {
    return jsonResponse(
      { ok: false, message: error?.message || "AI 크레딧 확인 중 오류가 발생했습니다." },
      503,
    );
  }

  if (!consumeResult?.ok) {
    return jsonResponse(
      {
        ok: false,
        code: "INSUFFICIENT_CREDITS",
        remainingAiCredits: Number(consumeResult?.remaining_credits) || 0,
        message: consumeResult?.message || "남은 AI 크레딧이 부족합니다. 이용권에서 AI 크레딧을 충전해주세요.",
      },
      402,
    );
  }

  let remainingAiCredits = Number(consumeResult.remaining_credits) || 0;

  const refundCreditSafely = async () => {
    try {
      const refunded = await callSupabaseRpc(
        "refund_ai_credit_for_user",
        { p_user_id: auth.user.id, p_amount: 1 },
        env,
      );
      if (refunded?.ok && Number.isFinite(Number(refunded.remaining_credits))) {
        remainingAiCredits = Number(refunded.remaining_credits);
        return true;
      }
    } catch (refundErr) {
      console.warn("refund_ai_credit_for_user failed:", refundErr?.message || refundErr);
    }
    return false;
  };

  try {
    const transcript = await transcribeAudio({
      apiKey,
      model: sttModel,
      audio,
      ext: audioExt,
      sttPrompt: rolePrompt.sttPrompt,
    });

    if (!transcript) {
      const refunded = await refundCreditSafely();
      return jsonResponse(
        {
          ok: false,
          code: "EMPTY_TRANSCRIPT",
          refunded,
          remainingAiCredits,
          message: "음성이 인식되지 않았습니다. 마이크 입력을 확인한 뒤 다시 시도해주세요. (차감된 크레딧은 자동 복구되었습니다.)",
        },
        422,
      );
    }

    const evaluation = await analyzeAnswer({
      apiKey,
      model: scoreModel,
      graderPrompt: rolePrompt.graderPrompt,
      transcript,
      question,
      modelAnswer,
      keywords,
      category,
      difficulty,
    });

    const fullEvaluation = {
      ...evaluation,
      model: {
        stt: sttModel,
        scoring: scoreModel,
      },
    };

    const saved = await saveAiEvaluationReport(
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
        model_stt: sttModel,
        model_scoring: scoreModel,
      },
      env,
    );

    return jsonResponse({
      ok: true,
      remainingAiCredits,
      reportId: saved?.id || null,
      evaluation: fullEvaluation,
    });
  } catch (error) {
    const refunded = await refundCreditSafely();
    return jsonResponse(
      {
        ok: false,
        refunded,
        remainingAiCredits,
        message: `${error?.message || "AI 채점 중 오류가 발생했습니다."}${refunded ? " (차감된 크레딧은 자동 복구되었습니다.)" : ""}`,
      },
      500,
    );
  }
};

export const onRequestGet = () => jsonResponse({ ok: false, message: "POST 요청만 지원합니다." }, 405);
