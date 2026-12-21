# dmax backend protocol

dmax does not require a backend SDK.

The backend contract is intentionally small:
- serve normal HTML for page loads
- serve JSON, text, HTML, or SSE for actions
- when streaming, emit plain `text/event-stream` frames
- use stable documented event names and payload shapes

If you know how normal `data-m-ex` / `data-m-get` / `data-m-post` wiring works, the backend side should feel like the same thing: small, explicit, and regular.

## Request header

Same-origin `dmAct` requests automatically send `Dm-Request: 1` (unless overridden by `^hs` / `^h`). Cross-origin requests omit it so simple `GET`s do not trigger a CORS preflight. A backend can check this header to distinguish declarative fetch/SSE requests from plain navigation or cross-site form posts.

## Content types

Typical response modes:
- `application/json` for `^json`
- `text/plain` for `^text`
- `text/html` for `^html`
- `text/event-stream` for `^sse`

For SSE, send at least:

```http
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

## SSE event names

dmax consumes these public SSE event names:
- `dm-signals`
- `dm-element`
- `dm-elements`
- `dm-close`

Standard SSE `id:` and `retry:` fields are honored on `^sse` actions: `id:` is sent back as `Last-Event-ID` on reconnect (an empty `id:` clears it), and `retry:` overrides the reconnect delay in ms.

You may emit one, the other, or both in the same stream.

## `dm-signals`

Patch signals with one event.

```text
event: dm-signals
data: {"count":1,"user":{"name":"Ada"}}

```

Semantics:
- payload must be JSON
- patching follows JSON Merge Patch style
- object fields merge shallow/deep by normal merge-patch rules
- `null` removes a field
- existing signal roots are updated in place

Example:

```text
event: dm-signals
data: {"feed":{"items":[1,2,3]},"req":{"busy":false}}

```

## `dm-element`

Patch one default whole element by sending raw HTML only.

```text
event: dm-element
data: <main id="app-shell"><h1>Orders</h1></main>

```

Default rules:
- payload is raw HTML, not JSON
- mode defaults to `outer`
- the root element must have an `id`
- dmax finds the live target by that id and morphs it

This is the preferred default case for full-fragment or full-page-root morphs because it avoids JSON parsing and repeated `selector` / `mode` fields.

## `dm-elements`

Patch DOM with named `data:` fields.

```text
event: dm-elements
data: selector #list
data: html <ul><li>A</li></ul>
data: mode inner

```

Fields:
- `selector`: optional CSS selector string
- `html` (or `dmElements` / `elements`): optional HTML string
- `useViewTransition`: optional (`true` wraps the DOM patch in `document.startViewTransition` unless `prefers-reduced-motion: reduce`)
- `mode`: optional; one of:
  - `outer`
  - `inner`
  - `replace`
  - `remove`
  - `before`
  - `after`
  - `append`
  - `prepend`

Notes:
- missing `mode` defaults to `outer`
- missing `selector` falls back to `#<root-id>` when `html` has a single root element with an `id`
- `outer` morphs the matched element itself
- `inner` morphs children only
- `replace` replaces the matched node
- `remove` ignores `html`
- relative modes insert around or inside each match; for those, explicit `selector` is still clearer

Examples:

```text
event: dm-elements
data: html <span id="status">ok</span>

```

```text
event: dm-elements
data: selector #rows
data: html <tr><td>new</td></tr>
data: mode append

```

### Fat page morph

For a whole-page refresh that should preserve as much live DOM state as possible, send one large default-root morph against a stable page root.

Client markup:

```html
<main id="app-shell">...</main>
```

SSE frame:

```text
event: dm-element
data: <main id="app-shell">...full new page body...</main>

```

Use this when the server already knows the next full page shape and you want one coarse morph instead of many small patches.

### Form state belongs to the server

When a morph ends, every form control it covered shows what the server's markup states: an input's `value`, a checkbox's or radio's `checked`, a textarea's text and an option's `selected` (a drop-down with no `selected` option shows its first enabled one). That includes a field the user edited, so a value the user still needs must reach the server first (post it on `change`) or live in a signal. The exceptions:

- the focused control keeps what the user is typing, and its caret;
- a control bound to a signal (`data-m-ex@.input^rw@q`) shows the signal, which the server sets with `dm-signals`;
- controls under `data-m-no^morph`, or among a component's client-owned children (`^no-children`), are left to the client;
- file inputs are never touched.

A subtree skipped by `data-m-v` still gets this reset, against the markup the server sent before.

### Skipping unchanged subtrees (`data-m-v`)

Stamp a non-empty `data-m-v` token on any element whose subtree only changes with that token (for example `data-m-v="16-high"`). When `morph` sees the same tag and the same `data-m-v` value on both live and incoming elements, it skips diffing that subtree — so the server may even send an empty stub (`<section id="board-slots" data-m-v="16-high"></section>`) until the token changes.

## `dm-close`

End a `^sse` stream permanently without triggering `^retry` or hidden-tab visibility reconnects:

```text
event: dm-close
data: session expired

```

`data:` is optional; when present it is stored in `^stat`'s `err` field.

### Multi-root mixed patches (`data-m-mode` / `data-m-target`)

Without a top-level `selector`, a single `dm-element` (or `dm-elements`) event may contain multiple roots with per-element `data-m-mode` and `data-m-target` attributes (stripped before insertion/morph):

```text
event: dm-element
data: <main id="app-shell">...</main><li id="row-9" data-m-mode="prepend" data-m-target="#rows">New</li><li id="row-1" data-m-mode="remove"></li>

```

### OOB-style side patches

If the main response is one large morph but a few extra targets should update separately, emit more `dm-elements` events after it.

```text
event: dm-element
data: <main id="app-shell">...full new page body...</main>

event: dm-element
data: <aside id="toast">saved</aside>

event: dm-elements
data: selector head title
data: mode outer
data: html <title>Orders · saved</title>

```

This gives the same practical effect people often want from OOB updates:
- one main page/body morph
- a few separately targeted patches
- no special backend SDK layer

A common pattern is:
1. patch status signals with `dm-signals`
2. morph the main page root with `dm-elements`
3. patch small side targets with extra `dm-elements`

## Streaming both kinds together

A stream may interleave signal and DOM work:

```text
event: dm-signals
data: {"req":{"busy":true}}

event: dm-elements
data: html <div id="spinner">Loading…</div>

event: dm-signals
data: {"items":[{"id":1,"title":"A"}],"req":{"busy":false,"complete":true}}

```

This is often enough. No SDK is required.

## Recommended action conventions

### Return JSON when
- the client mainly needs signal updates
- the response is data-first
- `data-m-...^json` is already the natural fit

### Return HTML when
- the server already renders the fragment
- DOM shape is the main output
- you want `^html` morphing/replacement

### Return SSE when
- work completes in steps
- you want mixed signal + HTML updates
- long-running or incremental responses matter

## Request-side conventions

dmax actions already provide a compact request contract:
- `+x` adds named inputs
- `^send-all` sends all signals
- `^url.x` forces values into the query string
- `^body.x` forces values into the body
- `^h.x` copies values into headers
- `^hs.sig` copies a header object
- `^auth.sig` sets authorization
- `^stat.sig` exposes grouped lifecycle state on the client

That means the backend can stay plain. It only needs to read normal HTTP inputs.

## Minimal SSE writers

### Nushell

```nu
def sse [event: string, data: any] {
  [
    $"event: ($event)"
    $"data: (($data | to json -r))"
    ""
    ""
  ] | str join "\n"
}
```

### Node

```js
const sse = (res, event, data) => {
  res.write(`event: ${event}\n`)
  res.write(`data: ${JSON.stringify(data)}\n\n`)
}
```

### Go

```go
func sse(w http.ResponseWriter, event string, v any) {
	b, _ := json.Marshal(v)
	fmt.Fprintf(w, "event: %s\n", event)
	fmt.Fprintf(w, "data: %s\n\n", b)
	if f, ok := w.(http.Flusher); ok { f.Flush() }
}
```

### .NET 10 single-file minimal API

```csharp
using System.Text.Json;

var app = WebApplication.CreateSlimBuilder(args).Build();

app.MapGet("/stream", async (HttpContext ctx) =>
{
    ctx.Response.Headers.ContentType = "text/event-stream";
    ctx.Response.Headers.CacheControl = "no-cache";

    static Task Sse(HttpResponse res, string ev, object data, CancellationToken ct) =>
        res.WriteAsync($"event: {ev}\ndata: {JsonSerializer.Serialize(data)}\n\n", ct);

    await Sse(ctx.Response, "dm-signals", new { count = 1, req = new { busy = true } }, ctx.RequestAborted);
    await ctx.Response.Body.FlushAsync(ctx.RequestAborted);

    await Task.Delay(250, ctx.RequestAborted);

    await ctx.Response.WriteAsync("event: dm-elements\ndata: selector #status\ndata: mode outer\ndata: html <span id=\"status\">ok</span>\n\n", ctx.RequestAborted);
    await ctx.Response.Body.FlushAsync(ctx.RequestAborted);
});

app.Run();
```

### Rust

```rust
use serde::Serialize;

fn sse<T: Serialize>(event: &str, data: &T) -> String {
    format!("event: {}\ndata: {}\n\n", event, serde_json::to_string(data).unwrap())
}
```

Example `axum` handler:

```rust
use axum::{response::Sse, response::sse::Event};
use futures::stream;
use serde_json::json;
use std::{convert::Infallible, time::Duration};
use tokio_stream::StreamExt;

async fn stream_dm() -> Sse<impl futures::Stream<Item = Result<Event, Infallible>>> {
    let items = vec![
        Ok(Event::default().event("dm-signals").data(json!({"req":{"busy":true}}).to_string())),
        Ok(Event::default().event("dm-elements").data("selector #status\nmode outer\nhtml <span id=\"status\">ok</span>")),
    ];
    Sse::new(stream::iter(items).throttle(Duration::from_millis(250)))
}
```

### Python

```python
import json

def sse(event, data):
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"
```

## HTTP/2–3 wire & 2026 browser delivery (0 B client JS)

Because `dmax` speaks plain HTTP `fetch()` and standard HTML/SSE, servers can stack native browser delivery optimizations without changing a single line of client JS:

1. **Compression Dictionary Transport (RFC 9842)** *(Chrome/Edge 130+, Firefox 161+; transparent fallback in Safari)* — Repeated HTML fragments share page chrome, table markup, and `data-m-*` attributes. Advertise a layout or prior response as a shared Brotli (`dcb`) or Zstd (`dcz`) dictionary:

   ```http
   Use-As-Dictionary: match="/api/*", match-dest=("document" "fetch"), id="shell-v1"
   Vary: Accept-Encoding, Available-Dictionary
   ```

   This shrinks stateless `data-m-get^html` / `dmFetch` HTML patches by **60–90%+** without the per-socket server RAM, proxy buffering, or cold-reconnect penalties of stateful streaming Brotli over persistent SSE.

2. **HTTP `103 Early Hints`** — While the backend queries the database for an SSR document, send `103 Early Hints` with `Link: </dmax.min.js>; rel=preload; as=script` so the ~21 KB runtime downloads and parses before HTML streaming starts.

3. **`No-Vary-Search` for `data-m-si^query` URLs** — When query signals or tracking params (`utm_*`, `tab`) shouldn't bust HTTP or Speculation Rules caches, emit `No-Vary-Search: params=("utm_source" "utm_medium")` (or `params, except=("page")`).

4. **Speculation Rules + Cross-Document View Transitions** — For multi-page links, combine `@view-transition { navigation: auto; }` (cross-browser Baseline 2026) with Chromium `<script type="speculationrules">` (`prefetch` on `eagerness: "moderate"`, selective `prerender` on `"conservative"`) for instant MPA navigation at zero router cost.

## What dmax intentionally does not need

These are intentionally outside the core backend contract:
- a required server SDK
- framework-specific response builders
- server-issued arbitrary client JS execution hooks
- hidden transport conventions beyond normal HTTP and SSE

The bias is:
- keep the wire obvious
- keep the runtime responsible for client behavior
- keep the backend free to be plain HTML/JSON/SSE

## Practical checklist

For a dmax backend, you usually only need:
1. normal HTML routes
2. normal JSON or HTML action endpoints
3. optional SSE endpoints emitting `dm-signals` and/or `dm-elements`
4. correct `Content-Type`
5. stable selectors and stable signal names

That is the whole protocol surface for most apps.
