import './dmax.js'

export const {
  dm, dmJsos, wireNode, dmScan, dmSet, dmBatch, dmSub, dmSel, dmSelAll, dmEl,
  dmGetHost, dmSetHost, dmAct, dmFetch, dmWc,
  applyDmaxPatchElements, applyDmaxPatchSigs, applyDmaxSse, consumeDmaxSseStream
} = globalThis

export default globalThis.dm
