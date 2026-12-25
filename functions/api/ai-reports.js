import {
  deleteAiEvaluationReport,
  jsonResponse,
  listAiEvaluationReports,
  verifySupabaseUser,
} from "../_lib/supabase-auth.js";

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestGet = async ({ request, env }) => {
  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  try {
    const reports = await listAiEvaluationReports(auth.user.id, env, 15);
    return jsonResponse({ ok: true, reports });
  } catch (error) {
    return jsonResponse(
      { ok: false, message: error?.message || "AI 평가 기록을 불러오지 못했습니다." },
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
  const reportId = String(url.searchParams.get("id") || "").trim();
  if (!reportId) {
    return jsonResponse({ ok: false, message: "삭제할 리포트 ID가 필요합니다." }, 400);
  }

  try {
    const result = await deleteAiEvaluationReport(auth.user.id, reportId, env);
    if (!result?.ok) {
      return jsonResponse({ ok: false, message: result?.message || "리포트 삭제에 실패했습니다." }, 400);
    }
    return jsonResponse({ ok: true });
  } catch (error) {
    return jsonResponse(
      { ok: false, message: error?.message || "리포트 삭제 중 오류가 발생했습니다." },
      502,
    );
  }
};
