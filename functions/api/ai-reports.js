import {
  deleteAiEvaluationReports,
  jsonResponse,
  listAiEvaluationReports,
  listSessionAiReportSlots,
  saveAiEvaluationReport,
  verifySupabaseUser,
} from "../_lib/supabase-auth.js";

const VALID_ROLES = new Set(["process", "package-test", "device", "personality"]);
const cleanText = (value, maxLen = 200) => String(value ?? "").trim().slice(0, maxLen);
const normalizeRoleId = (value) => {
  const normalized = cleanText(value, 40).toLowerCase();
  return VALID_ROLES.has(normalized) ? normalized : "process";
};
const normalizeIsoString = (value) => {
  const raw = cleanText(value, 40);
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
};

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestGet = async ({ request, env }) => {
  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  try {
    const reports = await listAiEvaluationReports(auth.user.id, env, 140);
    return jsonResponse({ ok: true, reports });
  } catch (error) {
    return jsonResponse(
      { ok: false, message: error?.message || "AI 평가 기록을 불러오지 못했습니다." },
      502,
    );
  }
};

export const onRequestPost = async ({ request, env }) => {
  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, message: "올바른 JSON 요청이 아닙니다." }, 400);
  }

  const rawItems = Array.isArray(body?.items) ? body.items : [];
  if (!rawItems.length) {
    return jsonResponse({ ok: true, savedCount: 0, reportIds: [] });
  }
  if (rawItems.length > 15) {
    return jsonResponse({ ok: false, message: "한 번에 최대 15문항까지만 저장할 수 있습니다." }, 400);
  }

  const sanitizedItems = [];
  for (const item of rawItems) {
    const sessionId = cleanText(item?.sessionId, 64);
    const questionText = cleanText(item?.questionText, 1200);
    const parsedSlot = Number(item?.sessionSlot);
    const parsedTotal = Number(item?.sessionTotal);
    if (!/^[-a-zA-Z0-9_]{8,64}$/.test(sessionId) || !questionText) continue;
    const sessionSlot = Number.isInteger(parsedSlot) && parsedSlot >= 0 && parsedSlot <= 14 ? parsedSlot : 0;
    const sessionTotal = Number.isInteger(parsedTotal) && parsedTotal >= 1 && parsedTotal <= 15 ? parsedTotal : 7;
    const roleId = normalizeRoleId(item?.roleId);
    const sessionRole = normalizeRoleId(item?.sessionRole || roleId);
    sanitizedItems.push({
      sessionId,
      sessionRole,
      sessionStartedAt: normalizeIsoString(item?.sessionStartedAt),
      sessionSlot,
      sessionTotal,
      sectionLabel: cleanText(item?.sectionLabel, 40),
      roleId,
      questionId: cleanText(item?.questionId, 80),
      category: cleanText(item?.category, 120),
      difficulty: cleanText(item?.difficulty, 60),
      questionText,
    });
  }

  if (!sanitizedItems.length) {
    return jsonResponse({ ok: false, message: "저장할 유효한 무응답 문항 정보가 없습니다." }, 400);
  }

  try {
    const existingSlotsBySession = new Map();
    const distinctSessionIds = Array.from(new Set(sanitizedItems.map((item) => item.sessionId)));
    for (const sid of distinctSessionIds) {
      const slots = await listSessionAiReportSlots(auth.user.id, sid, env);
      existingSlotsBySession.set(sid, slots);
    }

    const reportIds = [];
    for (const item of sanitizedItems) {
      const slots = existingSlotsBySession.get(item.sessionId);
      if (slots?.has(item.sessionSlot)) continue;

      const saved = await saveAiEvaluationReport(
        {
          user_id: auth.user.id,
          role_id: item.roleId,
          question_id: item.questionId,
          category: item.category,
          difficulty: item.difficulty,
          question_text: item.questionText,
          transcript: "",
          total_score: 0,
          evaluation_json: {
            status: "unanswered",
            sessionId: item.sessionId,
            sessionRole: item.sessionRole,
            sessionStartedAt: item.sessionStartedAt,
            sessionSlot: item.sessionSlot,
            sessionTotal: item.sessionTotal,
            sectionLabel: item.sectionLabel,
          },
          model_stt: "",
          model_scoring: "",
        },
        env,
      );
      if (saved?.id) {
        reportIds.push(saved.id);
      }
      slots?.add(item.sessionSlot);
    }

    return jsonResponse({ ok: true, savedCount: reportIds.length, reportIds });
  } catch (error) {
    return jsonResponse(
      { ok: false, message: error?.message || "무응답 리포트 저장 중 오류가 발생했습니다." },
      502,
    );
  }
};

export const onRequestDelete = async ({ request, env }) => {
  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  const url = new URL(request.url);
  const rawIds = String(url.searchParams.get("ids") || "").trim();
  const singleId = String(url.searchParams.get("id") || "").trim();
  const ids = rawIds
    ? rawIds.split(",").map((part) => part.trim()).filter(Boolean)
    : singleId
      ? [singleId]
      : [];

  if (!ids.length) {
    return jsonResponse({ ok: false, message: "삭제할 리포트 ID가 필요합니다." }, 400);
  }

  try {
    const result = await deleteAiEvaluationReports(auth.user.id, ids, env);
    if (!result?.ok) {
      return jsonResponse({ ok: false, message: result?.message || "리포트 삭제에 실패했습니다." }, 400);
    }
    return jsonResponse({ ok: true, deletedCount: result.deletedCount });
  } catch (error) {
    return jsonResponse(
      { ok: false, message: error?.message || "리포트 삭제 중 오류가 발생했습니다." },
      502,
    );
  }
};
