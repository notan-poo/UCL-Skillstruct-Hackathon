<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Study AI architecture

- Use browser-owner HttpOnly credentials and hashed server-side ownership, never session URLs as access tokens; Phase 1 has no app-account identity.
- Centralise owner cookie options; HTTPS uses Secure, SameSite=None and Partitioned for embedded previews, and deletion uses identical attributes so private access remains reliable without cross-site credential sharing.
- Keep private tables inaccessible to browser Data API clients and verify browser ownership before server persistence; privileged lookup is limited to credential validation.
- Keep student/evaluator/summary prompts separate, with correctness assessment confined to the evaluator; context compaction must preserve attribution without judging claims.
- Validate structured AI output and transcript quotations before saving reports; streaming exposes only the decoded reply string.
- Use server functions for app reads/mutations and a same-origin server route for streaming; private data must never enter shared caches or transcript logs.
- Record knowledge as source-session contributions and commit report/knowledge changes transactionally; deletion must preserve other lessons' evidence.
- Enforce request deduplication, turn limits and generation leases in the database; UI checks are not the authority for cost limits.
- Centralise AI model IDs and budgets in the provider adapter and regenerate all selected gateway contracts together; SDK surface types govern payloads.
- Persist lesson-specific student settings on sessions and construct response intent from completed turns in a shared module; this keeps personality separate from correctness and excludes interrupted self-repetition.
- Browser voice teaching requires verified on-device Web Speech support and sets processLocally=true with no remote fallback; this preserves the approved processor boundary.

- Store classroom rosters on private sessions and run independently contextualised students with at most two rotating or explicitly addressed responders per database-leased teacher turn; this bounds cost and preserves pupil attribution without pooling beliefs across classroom and single-student lessons.
