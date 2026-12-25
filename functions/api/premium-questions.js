import { PREMIUM_ANSWERS } from "../_data/premium-answers.js";
import { getUserEntitlement, jsonResponse, verifyUserOrAdmin } from "../_lib/supabase-auth.js";

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestGet = async ({ request, env }) => {
  const auth = await verifyUserOrAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  if (auth.isAdmin) {
    return jsonResponse({
      ok: true,
      answers: PREMIUM_ANSWERS,
      count: Object.keys(PREMIUM_ANSWERS).length,
      entitlement: {
        configured: true,
        isPremium: true,
        isAdmin: true,
        plan: "pass",
        passExpiresAt: null,
        aiCredits: 999,
      },
    });
  }

  try {
    const entitlement = await getUserEntitlement(auth.user.id, env);
    if (!entitlement.configured) {
      return jsonResponse(
        { ok: false, message: "유료 콘텐츠 서버 설정(SUPABASE_SERVICE_ROLE_KEY)이 필요합니다." },
        503,
      );
    }
    if (!entitlement.isPremium) {
      return jsonResponse(
        { ok: false, message: "전체 질문과 2분 심화 답안은 반면뿌 패밀리 멤버십이 필요합니다." },
        403,
      );
    }

    return jsonResponse({
      ok: true,
      answers: PREMIUM_ANSWERS,
      count: Object.keys(PREMIUM_ANSWERS).length,
      entitlement,
    });
  } catch (error) {
    return jsonResponse({ ok: false, message: error.message || "프리미엄 답안을 불러오지 못했습니다." }, 502);
  }
};
