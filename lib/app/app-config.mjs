// Edition switch: "personal" keeps Yongju's own deployment exactly as it is
// (ChatGPT sign-in, AI workroom, Notion diagnostics). "service" is the build
// that friends install: Google sign-in, per-user settings, no personal tools.

export const DEFAULT_TIME_ZONE = "Asia/Seoul";

/**
 * @param {{ APP_EDITION?: string, APP_NAME?: string, ALLOWED_EMAILS?: string } | undefined} source
 */
export function buildAppConfig(source) {
  const edition = source?.APP_EDITION?.trim().toLowerCase() === "service" ? "service" : "personal";
  const service = edition === "service";
  const appName = source?.APP_NAME?.trim() || "YONGJU OS";
  return {
    edition,
    appName,
    tagline: service ? "나의 하루 실행 노트" : "개인 실행 운영체제",
    accessBadge: service ? "내 기록만 보입니다" : "Owner-only",
    accessNote: service ? "다른 사용자는 내 기록을 볼 수 없습니다." : "외부 발송과 공개는 승인 후에만 실행됩니다.",
    learningLabel: service ? "학습일지" : "Lam 학습일지",
    learningEntryPrefix: service ? "학습" : "Lam 학습",
    defaultTimeZone: DEFAULT_TIME_ZONE,
    features: {
      workroom: !service,
      roadmap: !service,
      systemDiagnostics: !service,
      googleSignIn: service,
      accountDeletion: service,
      offlineApp: service,
    },
    allowedEmails: parseEmailList(source?.ALLOWED_EMAILS),
  };
}

/** @param {string | undefined} value */
export function parseEmailList(value) {
  if (!value) return [];
  return value.split(/[\s,]+/).map((email) => email.trim().toLowerCase()).filter(Boolean);
}

/**
 * Empty allowlist means anyone with a verified Google account may sign in.
 * @param {string[]} allowedEmails
 * @param {string} email
 */
export function isEmailAllowed(allowedEmails, email) {
  if (!allowedEmails.length) return true;
  return allowedEmails.includes(String(email).trim().toLowerCase());
}
