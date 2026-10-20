// Plain-language text for the Gmail / mail-action error codes in docs/contracts/ux-04-work-projects.md (UX-05).
// The code itself stays out of the sentence; callers keep it as data-code for debugging.
const TEXT: Record<string, string> = {
  gmail_rate_limited: "Gmail 요청이 잠시 많습니다. 몇 분 뒤 다시 눌러 주세요.",
  gmail_unavailable: "Gmail에서 응답을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
  gmail_auth_expired: "Gmail 연결이 만료됐습니다. 설정에서 다시 연결해 주세요.",
  gmail_permission_error: "Gmail 읽기 권한이 없습니다. 설정에서 다시 연결해 주세요.",
  gmail_scope_insufficient: "Gmail 읽기 권한이 부족합니다. 설정에서 다시 연결해 주세요.",
  gmail_account_mismatch: "사이트 로그인 계정과 다른 Gmail 계정입니다. 같은 계정으로 다시 연결해 주세요.",
  gmail_not_connected: "Gmail이 연결되어 있지 않습니다.",
  gmail_not_configured: "서버에 Gmail 설정이 아직 없습니다.",
  gmail_label_missing: "Gmail에서 이 라벨을 찾지 못했습니다. 라벨 이름이나 삭제 여부를 확인해 주세요.",
  gmail_label_not_selected: "연결된 라벨이 아닙니다. 새로고침 후 다시 확인해 주세요.",
  gmail_source_missing: "원문 메일을 찾지 못했습니다.",
  gmail_attachment_too_large: "512 KB보다 큰 첨부는 저장하지 않습니다. Gmail 원문에서 열어 주세요.",
  project_not_found: "프로젝트를 찾지 못했습니다. 보관됐는지 확인해 주세요.",
  version_conflict: "다른 곳에서 먼저 바뀌었습니다. 최신 상태를 다시 불러왔습니다.",
  evidence_mismatch: "원문에 없는 인용입니다. 메일 본문에서 그대로 복사해 붙여 주세요.",
  invalid_transition: "지금 상태에서는 바꿀 수 없습니다. 새로고침 후 다시 확인해 주세요.",
  duplicate_action_conflict: "같은 요청이 이미 정리되어 있습니다.",
  unauthenticated: "로그인이 끝났습니다. 다시 로그인해 주세요.",
  storage_unavailable: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
};
export const gmailErrorText = (code: string) => TEXT[code] ?? "요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
