// TypeScript definitions for dm-tools.js (2D/3D X-Ray DevTools & UX/Motion Auditor)

export interface DmToolsViewPatch {
  rx?: number
  ry?: number
  tx?: number
  ty?: number
  scale?: number
}

export interface DmToolsFilterPatch {
  kind?: string
  endpoint?: string
  query?: string
}

export interface DmToolsAuditIssue {
  rule: string
  severity: 'high' | 'warn' | 'info'
  selector: string
  detail: string
  prop?: string
  durMs?: number
  timing?: string
}

export interface DmToolsAuditResult {
  checked: number
  issueCount: number
  byRule: Record<string, number>
  issues: DmToolsAuditIssue[]
}

export interface DmToolsSnapshotOptions {
  limit?: number
  motion?: boolean
  ux?: boolean
}

export interface DmToolsSnapshot {
  wireBytes: number
  morphCount: number
  noopMorphs: number
  medianMorphMs: number
  vitals: Record<string, unknown>
  routes: { endpoint: string; count: number; bytes: number; sseOpen: boolean }[]
  topChurn: { selector: string; morphs: number; noop: number }[]
  signals: Record<string, unknown>
  recentEvents: Record<string, unknown>[]
  motion?: DmToolsAuditResult
  ux?: DmToolsAuditResult
}

export interface DmToolsApi {
  show(): void
  hide(): void
  toggleVisible(): void
  open(from?: Element | null): void
  close(): void
  toggle(from?: Element | null): void
  popout(): void
  set3d(on: boolean): void
  toggle3d(): void
  setView(patch?: DmToolsViewPatch): void
  setFilter(patch?: DmToolsFilterPatch): void
  pause(on?: boolean): void
  clear(): void
  replay(evId?: number): void
  highlight(target?: string | Element | null): void
  slowTransitions(rate?: number): number
  auditMotion(root?: Element | null, opts?: { maxEls?: number; maxIssues?: number }): DmToolsAuditResult
  auditUx(root?: Element | null, opts?: { maxEls?: number; maxIssues?: number }): DmToolsAuditResult
  snapshot(opts?: DmToolsSnapshotOptions): DmToolsSnapshot
  getState(): Record<string, any>
  destroy(): void
}

export declare const dmTools: DmToolsApi
export default dmTools

declare global {
  var dmTools: DmToolsApi
  var dmToolsConfig: Record<string, unknown> | undefined
}
