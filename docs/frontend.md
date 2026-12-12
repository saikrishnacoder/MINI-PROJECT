# Tenor frontend

## Where to make changes

| Area | Location | Convention |
| --- | --- | --- |
| Palette, type, spacing and focus | `frontend/src/styles/tokens.css` and `base.css` | Use the shared tokens. Add view-specific rules only where the component needs them. |
| Forms and feedback | `FormField.jsx`, `ConfirmDialog.jsx`, `PageState.jsx` | Use labeled controls, specific errors and a recovery action. Return focus to a meaningful control after a dialog. |
| Lists | `DataTable.jsx` and `tables.css` | Give each table a caption and an empty state that explains the next action. |
| Navigation and public metadata | `frontend/src/routes` and `frontend/index.html` | Keep workspace routes lazy. Give public pages unique titles and descriptions. |
| Requests and data | `frontend/src/api/client.js` and `frontend/src/lib/queryClient.js` | Use the shared client and stable query keys. Invalidate affected queries after writes. |

## Interactive models

The homepage opens an editable architecture map. Move mode drags components.
Connect mode draws a wire between two components by dragging or selecting two
endpoints. **Save map** stores the layout and topology in the current browser,
where the guest trial can also open them. **Save to account** keeps the current
draft through sign-in or registration and saves one private homepage map per
account. Sign in on another device, or select **My map** in the workspace header,
to open the saved map with the same positions and connections. If your account
has a newer version, the editor lets you open it or replace it with the draft.
The homepage component list provides keyboard access to connections and coordinates.

The account map uses `GET` and `PUT /api/v1/account/map` and requires the
`0016_account_maps` database migration. Saves specify the version last opened
so simultaneous edits cannot silently overwrite an account map.

The trial trace explorer uses Three.js for the model, Anime.js for layer
selection, and Motion for React entrances. With WebGL unavailable or data
saving enabled, the layer controls update the CSS diagram and trace detail.

The private Architecture page loads its 3D map on demand from the current
revision. The component selector and the existing tables expose the same
connections in text. In a draft, drag components or set their coordinates
and edit the selected component, its connections and its trace links.
Topology changes save as a new architecture revision. Map positions stay
in the browser and do not affect architecture or impact hashes. The guest
map stores its topology and layout in the browser as well.
Shared action buttons use the shadcn/ui Radix Button
pattern with Tenor's CSS tokens.

## Checks before release

From `frontend`, run `npm ci`, `npm run lint`, `npm run test:run` and
`npm run build`. With the dev server running, verify the skip link using
Tab and Enter, sort a table with the keyboard, open and dismiss a dialog,
and test a narrow viewport and reduced-motion preferences. Check loading,
empty and failed requests as well as successful requests.

## Public pages and search

The homepage serves its title, description and social metadata in the initial
HTML. The guest workspace sets its own metadata when React renders. Sign-in,
registration and private workspace routes set `noindex` on navigation.

Configure the production host to serve the SPA on deep links and send
`X-Robots-Tag: noindex` on private/auth routes so the indexing directive is
available before JavaScript runs. Serve a 404 status for unknown public paths
where the host supports route-aware fallback. Once the public origin is set,
publish a sitemap containing the homepage and guest workspace.

## Engagement analytics

Analytics is off by default. To enable it, build the frontend with
`VITE_ANALYTICS_ENABLED=true` and set `ANALYTICS_ENABLED=true` on the API.
Collect INFO logs and group entries marked `tenor_engagement` by
`event` and time period. The recorded events are homepage and trial views,
trial audit runs, trial impact views, and successful project creations.

The collector accepts a fixed event name and ignores Global Privacy Control
requests. The client omits credentials from analytics requests. Event records
contain no account IDs, project IDs, draft text or URLs. The counts measure
actions and views. A repeat visit or action can increment the corresponding count.
