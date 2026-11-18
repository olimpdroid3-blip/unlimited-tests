<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- Keep tower-start nickname enrichment separate from `resolveMemberNickname`, which enforces walkthrough membership rules, so opening tower forms never depends on Telegram role lookup success.
- Scouting RPCs use the existing external admin client only in server modules; clear-all prepares the legacy archive projection from the unchanged server snapshot and calls one atomic RPC before best-effort storage cleanup, preventing partial resets.
- Telegram scouting runs only after tower/walkthrough routing and gives active video forms precedence, preserving interactive input ownership.

## Telegram bot work in Antigravity

- Work in this local repository. Do not use Lovable, invoke Lovable tools, spend Lovable credits, push commits, or deploy unless the user explicitly asks for that action. Keep edits local and reviewable.
- Before editing, inspect the relevant handler and tests. For the tower add flow, the entry points are `src/lib/gvg-tower-form.server.ts` (`startTowerForm`, reply-keyboard handler, and `tower:add` callback), with policy and nickname helpers in `src/lib/tower-form.ts` and Telegram update types in `src/routes/api/public/telegram/gvg-video-webhook.ts`.
- Tower requests can be started by any valid Telegram actor who clicks the configured tower panel or uses the add button in the configured chat/topic. Do not add an administrator, membership, or member-tag gate to tower-form entry. A failed `getChatMember` lookup must not block the form.
- Tower nickname display preference: ordinary member `tag`; administrator/creator `custom_title`; otherwise the actual actor's `@username`, then first/last name, then `Telegram <id>`. Use the actual callback/message sender, never the bot author in `callback.message.from`.
- Preserve location boundaries: tower workflow is chat `-1003978316922`, topic `8`; topic `4` is update-only; walkthrough intake is topic `108`. Do not route one workflow into another.
- Keep privileged tower actions privileged: marking a tower breached and deleting tower records remain administrator/creator-only. Walkthrough intake keeps its separate strict tag/title rules in `resolveMemberNickname`; do not reuse those rules to gate tower entry or loosen walkthrough policy accidentally.
- Treat live Telegram, Supabase, and deployment operations as production actions. Do not send test messages, create/delete live records, change webhook configuration, run migrations, or publish/deploy without an explicit user request. Prefer mocked/offline tests.
- Run focused tests for code changes, then relevant project checks. Report exactly what ran and any checks not performed. Do not claim that a local test proves a live Telegram interaction.
- Never read, print, copy, quote, commit, or send secret values to Antigravity, chat, logs, or test output. In particular, do not inspect `.env` or credential/state files. Refer only to environment-variable names. Use locally configured secret storage/environment variables; never put values in source code, prompts, docs, examples, screenshots, or terminal output.
- Runtime variable names found in the code include `TELEGRAM_GVG_VIDEO_BOT_TOKEN`, `GVG_SUPABASE_URL`, `GVG_SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `TELEGRAM_ADMIN_PASSWORD`, and `TELEGRAM_ADMIN_SESSION_SECRET`. The server-only bot/database/admin variables must stay server-side; never expose service-role keys or bot tokens to browser code.
- If a needed secret is missing, tell the user which variable name must be configured and where; do not ask them to paste its value into chat. Keep `.env`, `.env.*`, `.dev.vars`, and credential/state files out of version control.
