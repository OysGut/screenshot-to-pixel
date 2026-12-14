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

- Schema fidelity: class, attribute and code names in `src/types/geografiskeHendelser.ts` and `src/data/codelists.ts` follow the application schema «Geografiske hendelser» exactly (Norwegian, no abbreviations, no English statuses). Why: the prototype demonstrates the schema, and the Røntgenvisning shows stored objects verbatim.
- Every code list entry carries code, Norwegian label and Norwegian definition; `src/test/schemaValidation.test.ts` pins the number of values per list. Why: no value may be dropped.
- Schema restrictions and derived attributes (`/prioritet`, `/kompleksitet`, `/posisjon`, `/posisjonskvalitet`) live only in `src/utils/schemaValidation.ts`; scenario data calls those functions instead of hard-coding derived values. Why: one source of truth.
- The map uses `leaflet` directly through refs/effects, never `react-leaflet`, and is loaded with `React.lazy` inside `<ClientOnly>`; nothing reachable from a route may import `leaflet` statically. Why: Leaflet touches `window` on import and breaks server rendering.
- Map colours are CSS variables in `src/styles.css`, resolved at draw time with `getComputedStyle`; marker HTML is styled by the `gh-*` classes there. Why: Leaflet sets SVG attributes, which cannot hold `var()`.
- Base maps come from Kartverket's WMTS cache only. The dark base map is Kartverket gråtone with a CSS filter, not CARTO. Why: CARTO basemaps require an API key.
- All selectable objects go through the registry in `src/lib/situasjonsbilde.ts` (`byggRegister`); the detail panel renders generically from it. Why: new classes then get details, relations and JSON view without panel changes.
- Timeline rules (which forecast is visible, faint or hidden per time step, dimming of the current situation, playback order) live only in `src/lib/tidslinje.ts`, with tests in `src/test/tidslinje.test.ts`; the map only reads the result. Why: the visibility rule is a user requirement and must stay testable without Leaflet.
- The scenario is React state in `src/routes/index.tsx`; edits go through pure functions in `src/utils/schemaValidation.ts` (e.g. `medAktørPerspektiv`) that return a new object with derived attributes recomputed. Why: list, map and Røntgenvisning must update from one change.
- Class-specific additions to the detail panel (matrix, schema notes, legends) are small components rendered above the generic «Egenskaper» section in `Inspeksjonspanel.tsx`; the generic renderer stays the default. Why: keeps new classes working without panel changes.
- Selecting an object through `velgOgFokuser` turns on its map layer and, for a forecast hidden by the current time step, switches the timeline to «Sammenlign alle». Why: a selected object must always be visible on the map.
