const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "private, no-store",
    },
  });

export const getSupabaseEnv = (env) => ({
  supabaseUrl: String(env.SUPABASE_URL || env.PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, ""),
  supabaseAnonKey: String(env.SUPABASE_ANON_KEY || env.PUBLIC_SUPABASE_ANON_KEY || "").trim(),
  supabaseServiceKey: String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
});

export const extractBearerToken = (request) => {
  const header = String(request.headers.get("Authorization") || "");
  if (!header.toLowerCase().startsWith("bearer ")) return "";
  return header.slice(7).trim();
};

export const verifySupabaseUser = async (request, env) => {
  const { supabaseUrl, supabaseAnonKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      status: 503,
      message: "Supabase 인증 환경변수(SUPABASE_URL, SUPABASE_ANON_KEY) 설정이 필요합니다.",
    };
  }

  const token = extractBearerToken(request);
  if (!token) {
    return {
      ok: false,
      status: 401,
      message: "로그인이 필요합니다.",
    };
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 401,
        message: "로그인 세션이 만료되었습니다. 다시 로그인해주세요.",
      };
    }

    const user = await response.json().catch(() => null);
    if (!user?.id) {
      return {
        ok: false,
        status: 401,
        message: "유효한 사용자 정보를 확인할 수 없습니다.",
      };
    }

    return { ok: true, user, token };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      message: "인증 서버에 연결하지 못했습니다.",
    };
  }
};

export const getUserEntitlement = async (userId, env) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseServiceKey) {
    return {
      configured: false,
      isPremium: false,
      plan: "free",
      passExpiresAt: null,
      aiCredits: 0,
    };
  }

  const url = `${supabaseUrl}/rest/v1/user_entitlements?user_id=eq.${encodeURIComponent(userId)}&select=plan,pass_expires_at,ai_credits&limit=1`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      apikey: supabaseServiceKey,
      Authorization: `Bearer ${supabaseServiceKey}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`이용권 조회에 실패했습니다. (HTTP ${response.status}) ${detail.slice(0, 120)}`.trim());
  }

  const rows = await response.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) {
    return {
      configured: true,
      isPremium: false,
      plan: "free",
      passExpiresAt: null,
      aiCredits: 2,
    };
  }

  const expiresAt = row.pass_expires_at || null;
  const expiresMs = expiresAt ? Date.parse(expiresAt) : 0;
  const isPremium = row.plan === "pass" && Number.isFinite(expiresMs) && expiresMs > Date.now();

  return {
    configured: true,
    isPremium,
    plan: isPremium ? "pass" : "free",
    passExpiresAt: isPremium ? expiresAt : null,
    aiCredits: Number.isFinite(Number(row.ai_credits)) ? Math.max(0, Number(row.ai_credits)) : 0,
  };
};
