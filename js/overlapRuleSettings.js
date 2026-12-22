// Persists which rulebook the overlap checker (overlap.js) applies to
// Rule 7.4.3 foot positions: FIVB's updated wording (only a player whose
// feet have completely crossed a teammate's is at fault) or USA
// Volleyball's older, stricter wording (see RULES.md).
const STORAGE_KEY = 'volleyballViz.overlapRuleset';
export const OVERLAP_RULESETS = ['fivb', 'usav'];
export const DEFAULT_OVERLAP_RULESET = 'fivb';
export const OVERLAP_RULESET_LABELS = { fivb: 'FIVB', usav: 'USAV' };

// Cached because overlap checks read this on every drag frame.
let cached = null;

export function getOverlapRuleset() {
  if (cached === null) {
    const raw = localStorage.getItem(STORAGE_KEY);
    cached = OVERLAP_RULESETS.includes(raw) ? raw : DEFAULT_OVERLAP_RULESET;
  }
  return cached;
}

export function saveOverlapRuleset(ruleset) {
  if (!OVERLAP_RULESETS.includes(ruleset)) {
    return;
  }
  cached = ruleset;
  localStorage.setItem(STORAGE_KEY, ruleset);
}
