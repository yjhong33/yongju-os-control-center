// Plain-language text for the Gmail / mail-action error codes in docs/contracts/ux-04-work-projects.md (UX-05).
// The code itself stays out of the sentence; callers keep it as data-code for debugging.
const TEXT: Record<string, string> = {
  gmail_rate_limited: "Too many Gmail requests right now. Try again in a few minutes.",
  gmail_unavailable: "Gmail didn’t respond. Try again shortly.",
  gmail_auth_expired: "The Gmail connection expired. Reconnect it in Settings.",
  gmail_permission_error: "No Gmail read permission. Reconnect it in Settings.",
  gmail_scope_insufficient: "Gmail read permission is insufficient. Reconnect it in Settings.",
  gmail_account_mismatch: "That Gmail account differs from the one you signed in with. Reconnect with the same account.",
  gmail_not_connected: "Gmail isn’t connected.",
  gmail_not_configured: "Gmail isn’t set up on the server yet.",
  gmail_label_missing: "This label wasn’t found in Gmail. Check its name or whether it was deleted.",
  gmail_label_not_selected: "That label isn’t linked. Refresh and check again.",
  gmail_source_missing: "The original mail wasn’t found.",
  gmail_attachment_too_large: "Attachments over 512 KB aren’t saved. Open them in Gmail.",
  project_not_found: "Project not found. Check whether it was archived.",
  version_conflict: "It changed elsewhere first. The latest state was reloaded.",
  evidence_mismatch: "That quote isn’t in the mail. Copy it exactly from the mail text.",
  invalid_transition: "It can’t change from its current state. Refresh and check again.",
  duplicate_action_conflict: "This request is already recorded.",
  unauthenticated: "Your session ended. Please sign in again.",
  storage_unavailable: "Couldn’t save. Try again shortly.",
  already_linked_elsewhere: "This mail is already saved in another project and was left there.",
  gmail_read_limit: "Too many mails in one check. Try again; it continues where it stopped.",
  invalid_contract: "The server didn’t accept this request. Refresh and try again.",
};
export const gmailErrorText = (code: string) => TEXT[code] ?? "Couldn’t complete the request. Try again shortly.";
