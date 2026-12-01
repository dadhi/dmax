# What dmax can drop

Evidence from a server-rendered app that ran Datastar 1.0.5 for months. Each tab has one SSE stream that patches a large server-rendered fragment (about 9–23 KB raw per patch). It also tried Datastar Rocket web components and small JS islands for client-owned visuals. This note goes through dmax features that this record shows to be unneeded or harmful. Each item gives the evidence, its strength, and what to do.

Strength: **clear** = the feature is broken or contradicted by the platform; **strong** = measured harm in that app; **weak** = only non-use.

## Drop

| # | Feature | Evidence | Strength | Action |
| --- | --- | --- | --- | --- |
| 1 | `^br` / `^brotli` / `^gzip` / `^deflate` / `^compress` | They set `Accept-Encoding`, a forbidden request header that browsers strip from script requests. Compression is a server decision: a small Brotli window per stream cut server memory per stream by about two thirds, and one WebKit build needed bounded flush units. | clear | Dropped in the `drop:` commit of this stack (-748 bytes). |
| 2 | The `outerHTML` shortcut of patch mode `replace` | It lost the handle to the new node, so replaced markup was never bound. Replacing a large tree is still the right tool (a 1.16 MB tree: 1,185 ms morph vs 50–93 ms replace), but through the parsed node. | clear | Removed in the morph binding fix. |
| 3 | The `applied` history of SSE events | Every applied event kept its full HTML/JSON body for the stream's life. With one stream per tab, that is every fragment ever sent. | clear | Replaced by a count in the SSE parser fix. |

## Keep, with a documented rule

| # | Feature | Evidence | Rule |
| --- | --- | --- | --- |
| 4 | Client-side expressions in server-sent markup (`data-m-*` values are JavaScript) | A foreign fragment ran in the page's scope and ended the session. A quote in spliced user text ran as script. Wiring patched markup (the morph binding fix) makes this the normal path. | Patch only first-party markup. Never splice user or third-party text into an expression; send it as data (`dm-signals`) and bind it. |
| 5 | Write modes on server-owned values (`^inc`, `^dec`, `^merge`, local edits through `^rw`) | No optimistic updates: a value the client guesses misleads the user when the server disagrees. | Use write modes for client-local state only. For server-owned state, show in-flight status (`^stat`) and let the stream or the response carry the value. |
| 6 | `data-m-no^morph` | Datastar's `data-ignore-morph` only held while both old and new markup carried it. dmax skips a node when either side has it, which is safer. The cost: the server can never update that node again. | Use it for client-animated nodes the server must never touch. |
| 7 | Light-DOM `data-m-wc` inside a morphed root | Rocket components on a server-rendered list bought nothing: +11.3 KB brotli per page, +9 ms per open, leaks in 1.0.4, ids in a shadow root unreachable by a patch by id. A fat morph of the parent strips a light-DOM template back to the server's children. | A component inside a morphed root renders nothing into its light DOM (the server sends its children), or carries `data-m-no^morph`. Use components for browser-only mechanics, not for server content. |
| 8 | A user-edited control keeps its value across a morph (the `__tMorphInputValuePreserved` contract) | The app took the other side: a changed `data-signals` in morphed markup overwrites what the user typed, because the server is the truth. | Keep the contract (user wins while editing). Have the server send `dm-signals` when it must overwrite. dadhi/dmax#159 (server wins) was closed for this reason. |
| 9 | `^retry` without a cap | Datastar 1.0.5 never resets its retry count, and at the cap the page silently stays stale. | Keep unbounded. Jitter and final-401 added in the retry fix (jitter, final 401). |

## Watch (non-use only)

These were never used in the app's markup. That is weak evidence, not harm. Keep them unless other apps also don't use them.

- Patch modes `before`, `after`, `prepend`, `inner`: the app only used the outer morph and `append`. One fat outer morph per change was cheap enough: 1–12 ms per fragment across engines.
- `@_viewed`, `@_interval` (Datastar's `data-on-intersect`/`data-on-interval` were never used).
- Request `Cache-Control`/`Pragma` headers added by `^sse` and `^no-cache`: the server's response headers decide caching. These headers only make a cross-origin request non-simple (a CORS preflight). `fetch(…, { cache: 'no-store' })` is the platform switch.

## Not a drop: missing pieces

- A request marker header. Datastar sends `Datastar-Request: true`; a server can use it to refuse commands that are not fetches (a cross-site form cannot add a custom header) and to pick stream compression. dmax can do this per action with `^hs`. A default would need a same-origin rule, so cross-origin GETs to third-party APIs stay simple requests.
- The SSE `retry:` field is ignored. A server may send a random `retry:` per stream to spread reconnects.
- Strict CSP: a policy without `'unsafe-eval'`. the CSP nonce change compiles through a nonce'd script when `<html data-nonce>` is set.
