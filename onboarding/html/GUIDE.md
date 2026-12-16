# HTML review — the agent's guide

Read this once, before handling the first event of an HTML review; the edit-md skill covers everything else, the same as for Markdown.

## What the reviewer sees
The `.html` file rendered in a frame, beside the right pane of annotations and replies; never a live page.
The page's folder is served with it, so relative CSS, scripts, images and fonts load.
Its scripts run in the frame, on an origin of their own, so they cannot reach the review page or the API.

## What an annotation carries
- `scope: "span"` — selected text: `quote` and `lines` point at the text, `exact` as for Markdown.
- `scope: "block"` — a picked box (Alt+click, then widened or narrowed): `lines` are the element's whole range, `quote` its text.
- `html.element` — the start tag of the element pointed at, as in the file: `<div class="card">`.
  When `fileChanged: true`, or the lines no longer fit, find the element by this tag.
- `html.viewport` — the frame's width in pixels when the reviewer commented: a remark about a narrow layout came from a narrow frame.
- A comment on the whole page (`+ General`) carries `html.viewport` only.

## Acting on it
- Edit the `.html` source, or the stylesheet or script beside it.
- A save reloads the frame by itself, its highlights put back; `open` the file again only for a new round after a submit.
- Keep scripts you add in the file or beside it; an animation, a toggle or a tab strip runs as written.
- A variant is a file of its own, opened as its own review: `edit-md open b-denser-grid.html`, the name saying the intent.

## Labels
HTML has its own short list: 💬 comment, ❓ question, ✏️ change, ➡️ move here (the comment says where to), ✅ keep, ❌ drop.
When a review needs words of its own — "🟢 goes green", "🅰️ take from A" — set them for this review only with `edit-md labels <docId> --set`, and say so in a reply.

## Not yet for HTML
`push --quote`, `mark`, `show`, copying a selection's source, sealed words and change marks answer 409.
Name a place in words instead, with its element: "the second `<li>` of the pricing list".
Also not there yet: freezing an animation (⏸), viewport presets, points on empty space, sets, arrows and regions, screenshots.
