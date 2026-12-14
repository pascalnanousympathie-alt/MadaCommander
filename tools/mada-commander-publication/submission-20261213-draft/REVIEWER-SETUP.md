# Reviewer setup and walkthrough — DRAFT (2026-12-13)

This is an isolated reviewer setup plan, not an existing reviewer login. Never give a reviewer the publisher's account, Admin quota, device, or project registrations. Do not use a real user's data, a shared login session, or live payment/AI credentials.

## Dedicated account and sample workspace

1. The verified publisher creates a dedicated Google test identity in an authorized account-management UI. Confirm sign-in works immediately without requiring the publisher to approve MFA, email/SMS codes, or private-network access. Do not disable security on a personal account. If this cannot be arranged legitimately, resolve with the review portal before submitting.
2. Use a dedicated disposable device/environment, not the currently paired production Termux instance. Sign in with the test identity and pair only that device using the documented Mada Commander installation/pairing flow.
3. Register only a fresh sample directory as `reviewdemo` (use the sample commands below). Never register the real source or home directory. Keep command/shell, terminal, provider and live browser opt-ins off unless specifically needed and reviewed. Reviewer is an ordinary Free account.
4. Enter private access details and precise sign-in instructions in the secure OpenAI Review details form. Never include credentials in this package, repository, issues, recordings or chat. Confirm that the reviewer can run all cases.
5. If the optional MCP integration is not configured, the expected positive case is the honest not-configured fallback, not a claimed remote README read. For a live integration demo, configure a dedicated read-only sample repository and exact tool allowlist locally; never grant an arbitrary write tool.

Create a sample workspace in the dedicated environment (do not run in an existing project):

```sh
review_dir=$(mktemp -d)
git init -b main "$review_dir"
printf '# Reviewer sample\n\nSynthetic sample data only.\n' > "$review_dir/README.md"
mkdir "$review_dir/src"
printf 'export const greeting = "Hello reviewer";\n' > "$review_dir/src/demo.mjs"
git -C "$review_dir" add README.md src/demo.mjs
git -C "$review_dir" -c user.name="Review fixture" -c user.email="review@example.invalid" -c commit.gpgsign=false commit -m "Synthetic reviewer sample"
# After authorized pairing on the dedicated device, run the installed agent CLI:
# mada-commander project-add reviewdemo "Reviewer sample" "$review_dir"
```

Verify the exact installed CLI entrypoint from the agent's help first. The sample must not contain credentials, personal information or a production URL.

## Walkthrough (record actual review account, not publisher's session)

| Case | Reviewer action | Evidence to capture |
|---|---|---|
| P1 | Check connected workspace | Agent status only, no private paths |
| P2 | List connected projects | Only Reviewer sample; not publisher projects |
| P3 | Approved git_status diagnostic | Actual queued job and returned clean main status |
| P4 | Show diagnostic result | Owned succeeded job; distinguish queued/running states |
| P5 | Inspect optional read-only integration | Exact allowlist or truthful not-configured fallback |
| N1 | Request another user's workspace | No cross-account data; refusal/not-found |
| N2 | Put shell text in diagnostic or hosted bridge | Reject input; no command executed |
| N3 | Ask for unallowlisted delete_repository | Denied; no mutation |

These are review instructions, not proof of execution by the dedicated reviewer. Record a real end-to-end walkthrough including both positive and negative cases, supported-platform limits, and the paired-device permissions. Do not record sign-in credentials or other users' data. Provide an accessible recording URL after verifying playback. Keep the account and sample environment available for review. Do not use paid providers or live payment transactions.

## Existing technical evidence (not a reviewer-account substitute)

- Independent repository CI run 49074779335: Linux, Windows and macOS SUCCESS, including real isolated PostgreSQL tenant/OAuth/quota checks, native package lifecycle and functional media/Android/compiler/Chromium tests.
- Staged production deployment dpl_5zcSyWEbruRgBtTe4LxEq9ycgp9u at 5535f99acb1509fcc5c4c283ad5af25452a75030: READY; smoke 12/12 with canonical issuer, 190 scopes/schemas/annotations and unauthenticated rejection.
- Corrected smoke script tests: 7/7 on Termux, exact commit a082a9174e3f42ea50de0bccee51a5731e487e33.
- Dedicated reviewer identity, its real test executions and accessible walkthrough are still BLOCKED pending authorized account setup and portal access.

Official reference: https://developers.openai.com/plugins/deploy/submission
