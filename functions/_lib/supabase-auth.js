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

export const verifyAdminKey = (request, env) => {
  const provided = String(request.headers.get("X-Admin-Key") || "").trim();
  const expected = String(env.AI_ADMIN_KEY || "").trim();
  if (!expected) {
    return {
      ok: false,
      status: 503,
      configured: false,
      message: "Cloudflare 환경변수에 AI_ADMIN_KEY 설정이 필요합니다.",
    };
  }
  if (!provided || provided !== expected) {
    return {
      ok: false,
      status: 403,
      configured: true,
      message: "관리자 키가 일치하지 않습니다.",
    };
  }
  return { ok: true, isAdmin: true, configured: true };
};

export const isAdminEmail = (email, env) => {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return false;
  const allowlist = String(env.ADMIN_EMAILS || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(target);
};

export const verifyUserOrAdmin = async (request, env) => {
  const rawAdminKey = String(request.headers.get("X-Admin-Key") || "").trim();
  if (rawAdminKey) {
    const adminCheck = verifyAdminKey(request, env);
    if (!adminCheck.ok) {
      return {
        ok: false,
        status: adminCheck.status,
        message: adminCheck.message,
      };
    }
    return { ok: true, isAdmin: true, user: null, token: "" };
  }

  const auth = await verifySupabaseUser(request, env);
  if (!auth.ok) return auth;
  return { ...auth, isAdmin: isAdminEmail(auth.user?.email, env) };
};

export const getUserEntitlement = async (userId, env) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseServiceKey) {
    return {
      configured: false,
      isPremium: false,
      isEarlyMember: false,
      plan: "free",
      passExpiresAt: null,
      aiCredits: 0,
    };
  }

  const fetchEntitlementRow = async (selectCols) => {
    const url = `${supabaseUrl}/rest/v1/user_entitlements?user_id=eq.${encodeURIComponent(userId)}&select=${selectCols}&limit=1`;
    return fetch(url, {
      method: "GET",
      headers: {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        Accept: "application/json",
      },
    });
  };

  let response = await fetchEntitlementRow("plan,pass_expires_at,ai_credits,is_early_member");
  // Backward compatibility if DB migration adding is_early_member has not been applied yet.
  if (response.status === 400) {
    response = await fetchEntitlementRow("plan,pass_expires_at,ai_credits");
  }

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
      isEarlyMember: false,
      plan: "free",
      passExpiresAt: null,
      aiCredits: 1,
    };
  }

  const expiresAt = row.pass_expires_at || null;
  const expiresMs = expiresAt ? Date.parse(expiresAt) : 0;
  const isPremium = row.plan === "pass" && Number.isFinite(expiresMs) && expiresMs > Date.now();

  return {
    configured: true,
    isPremium,
    isEarlyMember: Boolean(row.is_early_member),
    plan: isPremium ? "pass" : "free",
    passExpiresAt: isPremium ? expiresAt : null,
    aiCredits: Number.isFinite(Number(row.ai_credits)) ? Math.max(0, Number(row.ai_credits)) : 0,
  };
};

export const callSupabaseRpc = async (fnName, body, env) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase 서버 설정(SUPABASE_SERVICE_ROLE_KEY)이 필요합니다.");
  }

  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
    method: "POST",
    headers: {
      apikey: supabaseServiceKey,
      Authorization: `Bearer ${supabaseServiceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body || {}),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`RPC(${fnName}) 호출 실패 (HTTP ${response.status}) ${detail.slice(0, 140)}`.trim());
  }

  return response.json().catch(() => null);
};

export const saveAiEvaluationReport = async (record, env) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseServiceKey) return null;

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/ai_evaluation_reports`, {
      method: "POST",
      headers: {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(record),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(`saveAiEvaluationReport skipped (HTTP ${response.status}): ${detail.slice(0, 140)}`);
      return null;
    }

    const rows = await response.json().catch(() => []);
    return Array.isArray(rows) ? rows[0] || null : rows;
  } catch (error) {
    console.warn("saveAiEvaluationReport error:", error?.message || error);
    return null;
  }
};

export const listAiEvaluationReports = async (userId, env, limit = 140) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  if (!supabaseUrl || !supabaseServiceKey || !userId) return [];

  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 140));
  const selectFields = "id,role_id,question_id,category,difficulty,question_text,transcript,total_score,evaluation_json,model_stt,model_scoring,created_at";
  const url = `${supabaseUrl}/rest/v1/ai_evaluation_reports?user_id=eq.${encodeURIComponent(userId)}&select=${selectFields}&order=created_at.desc&limit=${safeLimit}`;

  try {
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
      console.warn(`listAiEvaluationReports skipped (HTTP ${response.status}): ${detail.slice(0, 140)}`);
      return [];
    }

    const rows = await response.json().catch(() => []);
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.warn("listAiEvaluationReports error:", error?.message || error);
    return [];
  }
};

export const listSessionAiReportSlots = async (userId, sessionId, env) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  const slots = new Set();
  if (!supabaseUrl || !supabaseServiceKey || !userId || !sessionId) return slots;

  const url = `${supabaseUrl}/rest/v1/ai_evaluation_reports?user_id=eq.${encodeURIComponent(userId)}&evaluation_json->>sessionId=eq.${encodeURIComponent(sessionId)}&select=id,evaluation_json`;
  try {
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
      console.warn(`listSessionAiReportSlots skipped (HTTP ${response.status}): ${detail.slice(0, 140)}`);
      return slots;
    }

    const rows = await response.json().catch(() => []);
    if (Array.isArray(rows)) {
      for (const row of rows) {
        const slot = row?.evaluation_json?.sessionSlot;
        if (slot !== null && slot !== undefined && slot !== "" && Number.isInteger(Number(slot))) {
          slots.add(Number(slot));
        }
      }
    }
    return slots;
  } catch (error) {
    console.warn("listSessionAiReportSlots error:", error?.message || error);
    return slots;
  }
};

export const deleteAiEvaluationReports = async (userId, reportIds, env) => {
  const { supabaseUrl, supabaseServiceKey } = getSupabaseEnv(env);
  const cleanIds = Array.from(
    new Set(
      (Array.isArray(reportIds) ? reportIds : [])
        .map((id) => String(id || "").trim())
        .filter((id) => /^[a-zA-Z0-9_-]{4,80}$/.test(id)),
    ),
  ).slice(0, 50);

  if (!supabaseUrl || !supabaseServiceKey || !userId || !cleanIds.length) {
    return { ok: false, message: "삭제 요청 정보가 올바르지 않습니다." };
  }

  const url = `${supabaseUrl}/rest/v1/ai_evaluation_reports?id=in.(${cleanIds.join(",")})&user_id=eq.${encodeURIComponent(userId)}`;
  const response = await fetch(url, {
    method: "DELETE",
    headers: {
      apikey: supabaseServiceKey,
      Authorization: `Bearer ${supabaseServiceKey}`,
    },
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`리포트 삭제 실패 (HTTP ${response.status}) ${detail.slice(0, 120)}`.trim());
  }

  return { ok: true, deletedCount: cleanIds.length };
};

export const deleteAiEvaluationReport = async (userId, reportId, env) =>
  deleteAiEvaluationReports(userId, [reportId], env);
