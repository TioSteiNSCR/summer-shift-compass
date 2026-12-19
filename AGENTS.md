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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- No backend, database or server functions: all data lives in the browser's localStorage, keyed by military ID (user requirement: free static-style hosting). Read/write only through `src/lib/armazenamento.ts` and the `useApp`/`useDados` hooks.
- Business rules (rates, premium days, payment date, shift cycle) live as pure functions in `src/lib/regras.ts`, covered by `src/test/regras.test.ts`; screens never recompute them inline.
- The checklist catalog and its summary live in `src/lib/checklist.ts`, covered by `src/test/checklist.test.ts`; item ids are positional, so new items are appended at the end of a category (saved checklists refer to ids).
- Fields added to the saved data get a zod default in `armazenamento.ts`, so older saved data and backups keep loading.
- Dates are `YYYY-MM-DD` strings computed in UTC, so results do not shift with the device time zone.
