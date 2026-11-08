# Gmail Needs Attention connector

Status: implemented on PR #57; external Google OAuth is **not yet configured or user-authorized**. The feature must remain in its `not_configured`/`not_connected` state until both conditions are met.

## OAuth boundary

- `GET /api/gmail/connect` requires the authenticated Sites user and an available D1 binding.
- Authorization requests only `https://www.googleapis.com/auth/gmail.readonly`, use a random one-time state, S256 PKCE, and a fixed `GMAIL_REDIRECT_URI`.
- `GET /api/gmail/callback` binds the one-time state to the same `user_id`, rejects missing/broader granted scopes, and stores only an AES-GCM encrypted refresh token. The short-lived PKCE verifier is also encrypted. Access tokens exist only in request memory.
- Google identity, OAuth tokens, raw response bodies, message snippets, and email content are not written to application logs. The app stores no message body or snippet.
- Required server configuration names: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_TOKEN_ENCRYPTION_KEY` (32 bytes, base64url without padding), and `GMAIL_REDIRECT_URI`. Keep them in the hosting secret/config service; never commit values or expose them to a client bundle.

Google classifies [`gmail.readonly` as a restricted scope](https://developers.google.com/workspace/gmail/api/auth/scopes); the OAuth client owner must review Google's current [restricted-scope verification and security-assessment requirements](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification) before enabling a non-test deployment. Gmail's [`messages.list` API supports query filtering and page tokens](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list), which this connector uses. The user must personally complete Google's consent screen. No client or user consent was configured in this PR.

## `GET /api/gmail`

Requires the Sites session. With no server configuration it returns `{ "status": "not_configured", "messages": [] }`; with configuration but no user's connection it returns `not_connected`. A connected call refreshes an access token and requests one page (up to 30 items) using Gmail query `-in:spam -in:trash {is:unread is:important is:starred}`. It is not Inbox-only, so archived unread/important/starred messages remain eligible. `nextPageToken` supports explicit pagination. `messages.get` uses `format=metadata` and only requests From, Subject, Date, List-Unsubscribe, and List-Id; the Gmail snippet is returned to the authenticated browser as a transient preview and is not persisted.

Messages are collapsed to one per Gmail thread for the current page. Rules label explicit reply/approval requests `action_required`, McKinsey and research/newsletter content `research_insights`, Curlio daily mail `daily_briefing`, Gmail important/starred messages `important_information`, promotions `low_priority`, and other items `general`. The response includes a rule-based reason and confidence; it is not AI classification. Promotion-category messages are not dropped before classification, so McKinsey can still be shown as research.

## `POST /api/gmail`

Requires `{ clientMutationId, messageId, threadId, operation }`. Before a new status write, the server verifies the message/thread against the connected Gmail account with `format=minimal`; a replayed mutation returns the stored response without another upstream request. Operations are `done`, `hide`, `reopen`, and `snooze` (with `snoozedUntil` no more than 30 days ahead). Status is app-only, owner-scoped and idempotent by `(user_id, client_mutation_id)`. No operation changes Gmail read/unread state, labels, archive, trash, or sends mail.

OAuth denial, missing configuration, expired/revoked refresh tokens, insufficient scopes, Gmail API failure, and local status-save failure are reported as distinct non-secret states/codes. All responses are `private, no-store`.

## CI and Preview boundary

`.github/workflows/ci.yml` runs on PRs targeting `main`, pushes to `feature/personal-os-v2`, and manual dispatch. `pnpm validate:d1:migrations` sequentially applies all numbered migrations to a fresh, temporary Wrangler **local** D1 and removes it afterwards. This CI does not deploy or touch a remote D1.

The application is deployed by the managed Cloudflare Sites host, which injects the authenticated `oai-authenticated-user-*` identity headers. A direct Wrangler Worker deploy is not an equivalent authenticated Preview: it would bypass that hosting integration or require a separately reviewed Access/authentication setup. No such private preview integration exists in this repository. Do not publish a public preview Worker or bind it to the production D1 as a substitute.
