// TypeScript definitions for dm-style.js (OKLCH/APCA/CVD style engine & inspector panel)

export interface DmStyleDef {
  key: string
  var?: string
  label?: string
  kind?: string
  min?: number
  max?: number
  step?: number
  unit?: string
  default?: unknown
  [key: string]: unknown
}

export type DmStyleVals = Record<string, any>
export type DmStyleVars = Record<string, string>

export interface DmStyleExportOptions {
  dual?: boolean
  motion?: boolean
  recipe?: boolean
  selector?: string
}

export interface DmStylePinOptions {
  signal?: string
  open?: string
  help?: string
  panelName?: string
  panel?: string
  defs?: DmStyleDef[]
  appDefs?: DmStyleDef[]
  appTitle?: string
  appPresets?: Record<string, unknown>[]
  promote?: string[]
  anchor?: 'floating' | 'inline'
  dock?: '' | 'right'
  triggerLabel?: string
  icon?: string
  mount?: Element | null
  target?: Element | null
  persist?: string
  presetsKey?: string | false
  onChange?: (vals: DmStyleVals, vars: DmStyleVars) => void
  samples?: { id: string; label?: string; src: string }[]
  title?: string
  note?: string
  tools?: string
}

export interface DmStylePinHandle {
  root: Element
  panel: Element
  signal: string
  open: string
  help: string
  panelName: string
  defs: DmStyleDef[]
  anchor: 'floating' | 'inline'
  off: () => void
}

export interface DmStyleApi {
  defs: DmStyleDef[]
  panels: Record<string, DmStyleDef[]>
  FONT_PAIRS: Record<string, Record<string, any>>
  HARMONIES: Record<string, Record<string, any>>
  PROFILES: Record<string, Record<string, any>>
  PROFILE_SCHEMES: Record<string, Record<string, any>[]>
  NEUTRALS: Record<string, Record<string, any>>
  CONTRASTS: Record<string, Record<string, any>>
  SURFACES: Record<string, Record<string, any>>
  MOTIONS: Record<string, Record<string, any>>
  sampleImages: { id: string; label?: string; src: string }[]
  initVals(list?: DmStyleDef[]): DmStyleVals
  valsToVars(vals: DmStyleVals, list?: DmStyleDef[]): DmStyleVars
  applyVars(el: Element, vars: DmStyleVars): void
  reconcileVars(el: Element, vals: DmStyleVals, list?: DmStyleDef[]): DmStyleVars
  exportCss(vals: DmStyleVals, list?: DmStyleDef[], opts?: DmStyleExportOptions): string
  importVals(prev: DmStyleVals, raw: string, list?: DmStyleDef[]): DmStyleVals
  copy(vals: DmStyleVals, list?: DmStyleDef[], opts?: DmStyleExportOptions): Promise<boolean> | boolean
  promptImport(prev: DmStyleVals, list?: DmStyleDef[], promptFn?: (msg: string, def?: string) => string | null): DmStyleVals
  springLinear(stiffness?: number, damping?: number, mass?: number, samples?: number): string
  motionCss(vals?: DmStyleVals): string
  oklchToHex(oklch: string): string
  hexToOklch(hex: string): string
  oklchToRgb(L: number, C: number, H: number): [number, number, number]
  rgbToOklch(r: number, g: number, b: number): [number, number, number]
  clampChroma(L: number, C: number, H: number): number
  clampChromaP3(L: number, C: number, H: number): number
  parseOklch(str: string): { L: number; C: number; H: number } | null
  formatOklch(L: number, C: number, H: number): string
  apcaLc(fg: string | [number, number, number], bg: string | [number, number, number]): number
  wcagRatio(fg: string | [number, number, number], bg: string | [number, number, number]): number
  contrastInfo(vals: DmStyleVals): Record<string, any>
  bestOn(bg: string | [number, number, number], opts?: Record<string, any>): string
  cvdDeltaE(a: string | [number, number, number], b: string | [number, number, number], type?: string): number
  contrastBadge(vals: DmStyleVals): string
  contrastPart(vals: DmStyleVals, part: string): string
  contrastLevel(vals: DmStyleVals, part?: string): 'good' | 'warn' | 'bad'
  contrastHelp(vals?: DmStyleVals): string
  deriveTheme(vals: DmStyleVals): Record<string, any>
  deriveSemanticVars(vals: DmStyleVals, opts?: Record<string, any>): DmStyleVars
  patchMeta(vals: DmStyleVals, patch: Record<string, unknown>): DmStyleVals
  setToken(vals: DmStyleVals, key: string, value: unknown): DmStyleVals
  unpinToken(vals: DmStyleVals, key: string): DmStyleVals
  applyProfile(vals: DmStyleVals, profileId: string): DmStyleVals
  applyScheme(vals: DmStyleVals, schemeId: string): DmStyleVals
  fitToProfile(vals: DmStyleVals, profileId?: string): DmStyleVals
  projectToProfile(vals: DmStyleVals, profileId?: string): DmStyleVals
  extractRecipe(vals: DmStyleVals): Record<string, unknown>
  applyPreset(vals: DmStyleVals, preset: Record<string, unknown>, opts?: { keepMode?: boolean }): DmStyleVals
  diffProfile(vals: DmStyleVals, profileId?: string): Record<string, any>
  suggestPresetName(vals: DmStyleVals): string
  leverLabel(axis: string, value: number): string
  diagnose(vals: DmStyleVals): { ok: boolean; issues: Record<string, any>[]; [key: string]: any }
  harmonize(vals: DmStyleVals): DmStyleVals
  extractPaletteFromPixels(pixels: Uint8ClampedArray, width: number, height: number, k?: number): Record<string, any>
  extractPaletteFromImage(img: HTMLImageElement | HTMLCanvasElement, k?: number): Record<string, any>
  themeFromPalette(palette: Record<string, any>, anchorIdx?: number, baseVals?: DmStyleVals): DmStyleVals
  loadImageSrc(src: string, cb: (err: Error | null, palette?: Record<string, any>) => void): void
  loadImageFile(file: File, cb: (err: Error | null, palette?: Record<string, any>) => void): void
  panel(name?: string, list?: DmStyleDef[], opts?: DmStylePinOptions): HTMLTemplateElement | void
  pin(root: Element | null, opts?: DmStylePinOptions): DmStylePinHandle | undefined
}

export declare const dmStyle: DmStyleApi
export default dmStyle

declare global {
  var dmStyle: DmStyleApi
}
