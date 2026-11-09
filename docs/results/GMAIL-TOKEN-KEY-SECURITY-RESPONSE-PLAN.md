# Gmail Token Key Security Response Plan

Status: release-blocking finding; no production changes performed during this review.

## Evidence

- The production deployment serving 100% of traffic is Worker version `1eb8f9b0-66d5-4ce2-8916-6f1fcd824bb0` (version 101).
- Its version binding metadata reports `GMAIL_TOKEN_KEY` as `plain_text`.
- The Worker secret inventory separately reports a `GMAIL_TOKEN_KEY` secret.
- A later Dashboard-created Worker version, `b1e59ed6-3a87-45bd-8094-982b54289405` (version 102), has a `secret_text` binding for `GMAIL_TOKEN_KEY` and the message “암호 업데이트됨: GMAIL_TOKEN_KEY”. It is not receiving production traffic.
- The production D1 export contains one `gmail_connection` row and four `gmail_oauth_states` rows. Their contents and key values were not read or written by this review.
- No evidence of unauthorized access to the plaintext binding was established. The active version nevertheless contains a plaintext binding, so treat this as a potential confidentiality exposure until Cloudflare account access and audit logs are reviewed.

## Immediate containment

1. Keep PR #58 merge, production D1 migrations, and Worker deployment paused.
2. Do not print, export, copy, or place either key value or Gmail token data in logs, tickets, or source control.
3. Review Cloudflare account members, API tokens, and audit events for Worker settings/version reads or changes during the period when version 101 was active. Revoke only credentials confirmed to be unauthorized; record the review outcome without including secret values.
4. Preserve the currently registered secret value. Do not rotate it or alter the encrypted Gmail rows during triage.

## Safe reconciliation path

1. The operator previously reported that the Dashboard conversion retained the existing key value. This review did not independently compare values; preserve that value and do not display or send it to this repository.
2. Verify that the secret-only version contains the expected application code and production bindings before activation. Do not promote version 102 blindly if its code or bindings differ from the intended release.
3. In a separately approved controlled release, activate a version whose `GMAIL_TOKEN_KEY` binding is `secret_text` and has no same-name plaintext binding. Confirm the active version metadata after activation.
4. With the owner authenticated, make a read-only Gmail labels request and verify that the stored connection can decrypt and refresh. Do not run sync, mark mail read, change labels, or mutate Gmail.
5. If decryption fails, stop Gmail requests. Do not rotate the key, delete the connection, restore D1, or retry writes. Return to the last known compatible Worker version only after confirming its key behavior; keep the data intact and investigate the secret value through the secure operator workflow.
6. Before a later code deployment, add a release check that verifies the resulting version metadata identifies `GMAIL_TOKEN_KEY` as `secret_text`, and verify that the new active deployment is mapped to its source SHA.

## If unauthorized disclosure is confirmed

1. Declare a credential incident and restrict Cloudflare account/API access while preserving audit evidence.
2. Revoke and re-authorize the Gmail connection so a potentially exposed refresh token is invalidated.
3. Plan key rotation as a separate reviewed change. Existing ciphertext is bound to the old key; preserve the old key securely until existing Gmail data has been re-encrypted under the new key or the owner has explicitly reconnected. Never replace the key first and leave existing ciphertext stranded.
4. Verify token decryption, Gmail account identity, and row preservation in an isolated environment before any production key or data operation.
5. Record affected versions, access review, containment, and recovery evidence without recording secret or token values.

## Release gate

Production release remains blocked until the active Worker is confirmed to use the secret binding, the same-key compatibility is verified through an authenticated read-only Gmail request, the account-access review has no unresolved unauthorized access, and a fresh D1 backup is taken immediately before the approved migrations. Production migration, PR merge, and deployment each require the requested explicit approval.

## Verification update (2026-11-10)

- A fresh read-only comparison found 21 bindings in both versions. Their script ETags and `fetch`/`scheduled` handlers match. The only binding-type change is `GMAIL_TOKEN_KEY: plain_text → secret_text`; the `DB` binding remains `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`. Version 102 has no duplicate key binding and remains undeployed; version 101 still receives 100% of traffic.
- All other binding names, types, resource IDs and plain-text runtime values matched. Cloudflare intentionally does not return the secret value in metadata, so the same-key property cannot be independently compared here. The operator previously confirmed the Dashboard conversion kept the existing value byte-for-byte. No token value was read or emitted.
- Pattern scans of tracked repository files, reachable Git history, local Wrangler logs, the latest PR CI log, and the last production deployment log found no key-shaped value adjacent to `GMAIL_TOKEN_KEY`. This is not proof that no other copy exists. Cloudflare account audit log retrieval returned HTTP 403 / error 10000 with the current OAuth credentials; no audit events were available for review. The Cloudflare API requires `Account Settings Read` or `Account Settings Write` for the audit-log endpoint.
- The latest PR #58 commit `742c2a5ab304c4fd5097e0ef46341c4b7a6ee594` had CI PASS before this guard change. It does not cover the new guard until a new PR run completes.
- The mobile deployment workflow now stages a new Worker Version without moving traffic, requires the current active version and candidate to retain `GMAIL_TOKEN_KEY` as `secret_text`, compares all other binding identities and plain-text runtime values, checks the production D1 ID and required OIDC/Gmail Secrets, and only then assigns 100% traffic to the candidate. It also records the source SHA with the active Version ID. With version 101 currently active, the workflow will intentionally stop before upload; the separately approved secret-only version must be activated first.
- Gmail label/decryption/refresh-token verification was not run because Version 102 is not active and this task did not authorize a production Worker transition. No production Worker, D1, Git merge, or deployment change was made.
