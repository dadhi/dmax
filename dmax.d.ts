// TypeScript definitions for dmax (no-build first: works via ESM import or global <script src="dmax.js">)

export type DmUnsub = () => void

export interface DmTrustedPolicy {
  createHTML?: (input: string) => unknown
  createScript?: (input: string) => unknown
}

export interface DmFetchOptions {
  method?: string
  send?: boolean | 'all' | string[] | RegExp | Record<string, unknown>
  headers?: Record<string, string | null | undefined>
  body?: BodyInit | null
  sse?: boolean
  openHidden?: boolean
  retry?: number
  retryMax?: number
  key?: string
  signal?: AbortSignal
  timeout?: number
  stat?: string | boolean
  host?: Element | null
  mode?: 'outer' | 'inner' | 'replace' | 'append' | 'prepend' | 'before' | 'after' | 'remove' | 'morph'
  selector?: string
  vt?: boolean | string
  safe?: boolean
  html?: boolean
  priority?: 'high' | 'low' | 'auto'
  onData?: (payload: unknown) => void
  onErr?: (error: unknown) => void
}

export interface DmFetchResult<T = unknown> {
  ok: boolean
  status: number
  payload: T
  aborted: boolean
  timedOut: boolean
  closed: boolean
  error?: unknown
}

export interface DmFetchPromise<T = unknown> extends Promise<DmFetchResult<T>> {
  abort: () => void
}

export interface DmFetchApi {
  <T = unknown>(url: string | ((dm: Record<string, unknown>) => string), opts?: DmFetchOptions): DmFetchPromise<T>
  abort(key: string): void
}

export interface DmWcContext {
  get: <T = unknown>(path?: string) => T
  set: (pathOrObj: string | Record<string, unknown>, val?: unknown) => unknown
  sub: (path: string, fn: (val: unknown, detail?: unknown) => void) => DmUnsub
  emit: (event: string, detail?: unknown) => boolean
  state?: (name: string, on?: boolean) => boolean
  internals?: ElementInternals | null
  root: Element | ShadowRoot
}

export interface DmWcOptions {
  props?: string | string[]
  mode?: 'open' | 'closed' | null
  shadow?: 'open' | 'closed' | null
  ignoreChildren?: boolean
  delegatesFocus?: boolean
  formAssociated?: boolean
  formValue?: boolean
  registry?: CustomElementRegistry
  setup?: (host: HTMLElement, ctx: DmWcContext) => void | DmUnsub
  onMove?: (host: HTMLElement, ctx: DmWcContext) => void
}

export interface DmPatchElementsArgs {
  dmElement?: string
  dmElements?: string
  html?: string
  mode?: string
  selector?: string
  namespace?: 'html' | 'svg' | 'mathml'
  useViewTransition?: boolean | string
  vt?: boolean | string
  safe?: boolean | number
}

export interface DmPatchSignalsArgs {
  dmSignals?: string | Record<string, unknown>
  signals?: string | Record<string, unknown>
  onlyIfMissing?: boolean
}

export interface DmSseHooks {
  onRetry?: (ms: number) => void
  onId?: (id: string) => void
  onClose?: (reason: string) => void
  vt?: boolean | string
  safe?: boolean
}

export interface DmApi {
  dm: Record<string, any>
  dmJsos(val: unknown, spaces?: number | string): string
  wireNode(node: Element, attrName: string, attrValue: string): void
  dmScan(root?: Node | null): void
  dmSet<T = unknown>(target: string, val: T, dKey?: string): T
  dmSet<T extends Record<string, unknown>>(patch: T, val?: unknown, dKey?: string): T
  dmBatch<T>(fn: () => T): T
  dmSub(trigger: string, fn: (val: unknown, detail?: unknown) => void): DmUnsub
  dmSub(el: Element, trigger: string, fn: (val: unknown, detail?: unknown) => void): DmUnsub
  dmSel<E extends Element = Element>(selector: string, root?: ParentNode): E | null
  dmSelAll<E extends Element = Element>(selector: string, root?: ParentNode): E[]
  dmEl<E extends Element = HTMLElement>(id: string, root?: ParentNode | Element | null): E | null
  dmGetHost<T = unknown>(host: Element | null | undefined, path?: string): T
  dmSetHost<T = unknown>(host: Element, pathOrObj: string | Record<string, unknown>, val?: T): T
  dmAct(el: Element, dKey: string, dVal?: string): DmUnsub
  dmFetch: DmFetchApi
  dmWc(name: string, html: string, opts?: DmWcOptions | string | string[]): HTMLTemplateElement
  dmWc(template: HTMLTemplateElement, name: string, opts?: DmWcOptions): HTMLTemplateElement
  applyDmaxPatchElements(args: DmPatchElementsArgs): void
  applyDmaxPatchSigs(dKey: string, args: DmPatchSignalsArgs): void
  applyDmaxSse(raw: string, dKey?: string, sseHooks?: DmSseHooks): number
  consumeDmaxSseStream(
    body: ReadableStream<Uint8Array>,
    dKey?: string,
    actStats?: Record<string, unknown> | null,
    sseHooks?: DmSseHooks | null,
    host?: Element | null
  ): Promise<number>
}

export declare const dm: DmApi['dm']
export declare const dmJsos: DmApi['dmJsos']
export declare const wireNode: DmApi['wireNode']
export declare const dmScan: DmApi['dmScan']
export declare const dmSet: DmApi['dmSet']
export declare const dmBatch: DmApi['dmBatch']
export declare const dmSub: DmApi['dmSub']
export declare const dmSel: DmApi['dmSel']
export declare const dmSelAll: DmApi['dmSelAll']
export declare const dmEl: DmApi['dmEl']
export declare const dmGetHost: DmApi['dmGetHost']
export declare const dmSetHost: DmApi['dmSetHost']
export declare const dmAct: DmApi['dmAct']
export declare const dmFetch: DmApi['dmFetch']
export declare const dmWc: DmApi['dmWc']
export declare const applyDmaxPatchElements: DmApi['applyDmaxPatchElements']
export declare const applyDmaxPatchSigs: DmApi['applyDmaxPatchSigs']
export declare const applyDmaxSse: DmApi['applyDmaxSse']
export declare const consumeDmaxSseStream: DmApi['consumeDmaxSseStream']
export default dm

declare global {
  var dm: DmApi['dm']
  var dmJsos: DmApi['dmJsos']
  var wireNode: DmApi['wireNode']
  var dmScan: DmApi['dmScan']
  var dmSet: DmApi['dmSet']
  var dmBatch: DmApi['dmBatch']
  var dmSub: DmApi['dmSub']
  var dmSel: DmApi['dmSel']
  var dmSelAll: DmApi['dmSelAll']
  var dmEl: DmApi['dmEl']
  var dmGetHost: DmApi['dmGetHost']
  var dmSetHost: DmApi['dmSetHost']
  var dmAct: DmApi['dmAct']
  var dmFetch: DmApi['dmFetch']
  var dmWc: DmApi['dmWc']
  var applyDmaxPatchElements: DmApi['applyDmaxPatchElements']
  var applyDmaxPatchSigs: DmApi['applyDmaxPatchSigs']
  var applyDmaxSse: DmApi['applyDmaxSse']
  var consumeDmaxSseStream: DmApi['consumeDmaxSseStream']
  var dmNoAutoScan: boolean | undefined
  var dmTrustedPolicy: DmTrustedPolicy | undefined
}
