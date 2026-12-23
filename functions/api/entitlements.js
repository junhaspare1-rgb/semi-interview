import { getUserEntitlement, jsonResponse, verifySupabaseUser } from "../_lib/supabase-auth.js";

export const onRequestOptions = () => jsonResponse({ ok: true });

export const onRequestGet = async ({ request, env }) => {
  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, message: auth.message }, auth.status);
  }

  try {
    const entitlement = await getUserEntitlement(auth.user.id, env);
    return jsonResponse({ ok: true, ...entitlement });
  } catch (error) {
    return jsonResponse({ ok: false, message: error.message || "이용권 조회 중 오류가 발생했습니다." }, 502);
  }
};
