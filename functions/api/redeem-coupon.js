import { getSupabaseEnv, jsonResponse, verifySupabaseUser } from "../_lib/supabase-auth.js";

const COUPON_PATTERN = /^[A-Z0-9-]{4,40}$/;

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestGet = () => jsonResponse({ ok: false, message: "POST 요청만 지원합니다." }, 405);

export const onRequestPost = async ({ request, env }) => {
  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseServiceKey) {
    return jsonResponse(
      { ok: false, message: "쿠폰 서버 설정(SUPABASE_SERVICE_ROLE_KEY)이 필요합니다." },
      503,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (error) {
    return jsonResponse({ ok: false, message: "올바른 JSON 요청이 아닙니다." }, 400);
  }

  const rawCode = String(body?.code || "").replace(/\s+/g, "").toUpperCase();
  if (!COUPON_PATTERN.test(rawCode)) {
    return jsonResponse({ ok: false, message: "쿠폰 코드 형식을 확인해주세요. (영문/숫자/하이픈)" }, 400);
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/redeem_coupon_for_user`, {
      method: "POST",
      headers: {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_user_id: auth.user.id,
        p_code: rawCode,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return jsonResponse(
        { ok: false, message: `쿠폰 처리 중 오류가 발생했습니다. (HTTP ${response.status}) ${detail.slice(0, 100)}`.trim() },
        502,
      );
    }

    const result = await response.json().catch(() => ({ ok: false, message: "응답 해석에 실패했습니다." }));
    if (!result?.ok) {
      return jsonResponse({ ok: false, message: result?.message || "사용할 수 없는 쿠폰입니다." }, 400);
    }

    return jsonResponse({
      ok: true,
      code: rawCode,
      label: result.label || "",
      passDaysGranted: Number(result.pass_days_granted) || 0,
      aiCreditsGranted: Number(result.ai_credits_granted) || 0,
      plan: result.plan || "pass",
      passExpiresAt: result.pass_expires_at || null,
      aiCredits: Number(result.ai_credits) || 0,
      isPremium: result.plan === "pass",
      message: result.message || "쿠폰이 등록되었습니다.",
    });
  } catch (error) {
    return jsonResponse({ ok: false, message: error.message || "쿠폰 서버 연결에 실패했습니다." }, 502);
  }
};
