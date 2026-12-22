import { FRONT_ROW, BACK_ROW, FRONT_BACK_PAIRS } from './config.js';
import { getPlayerExtents } from './playerIconSettings.js';
import { getOverlapRuleset } from './overlapRuleSettings.js';

// Rule 7.4.3 judges position by foot contact, not a single reference
// point. A puck has no feet, so its circle edge stands in as the foot
// boundary; a mannequin uses the exact axis-aligned extents of its
// staggered feet (see playerIconSettings.js's getPlayerExtents).
//
// FIVB: a player is only in violation once its entire footprint has
// crossed completely past the other player's (i.e. the two no longer
// overlap at all in the wrong order). Any partial overlap, even if the
// anchors are already "swapped", is still legal - hence a tolerance equal
// to a full footprint width/depth rather than a near-zero epsilon.
//
// USAV: keeps the older wording, where the front-row (or outside) player
// must have part of a foot strictly closer to the center line (or
// sideline) than the other player's closest foot. With both footprints
// the same size, that means the anchors must be in strict order - no
// overlap allowance, and a dead-even tie is a fault. The tolerance is a
// tiny negative epsilon rather than 0 so the "Lock to Legal" clamp can
// stop a drag just short of a tie instead of exactly on it.
// Functions (not cached consts) so they track the extents and ruleset
// live as the icon style/size/ruleset settings change.
const USAV_STRICT_EPSILON = 0.5;

function toleranceX() {
  return getOverlapRuleset() === 'usav' ? -USAV_STRICT_EPSILON : getPlayerExtents().halfWidth * 2;
}

function toleranceY() {
  return getOverlapRuleset() === 'usav' ? -USAV_STRICT_EPSILON : getPlayerExtents().halfDepth * 2;
}

// Where a boundary line (guide, violation or clamp line) for a pair sits
// along its axis, given which of the two players is the anchor it hangs
// off. Both renderers draw through this so the line always matches
// whichever ruleset checkOverlap is applying. `zoneA`/`zoneB` are the
// pair's canonical order ([left, right] or [front, back]).
//  - FIVB: the line marks the edge the other player's far foot must reach.
//  - USAV: the line marks the near edge of the anchor's feet that the
//    other player must be strictly beyond - for a left/right pair that's
//    the outer edge toward whichever sideline the outside player uses.
export function getBoundaryLineAnchor(zoneA, zoneB, axis, anchorIsA, posA, posB) {
  const extents = getPlayerExtents();
  const anchorPos = anchorIsA ? posA : posB;

  if (getOverlapRuleset() === 'usav') {
    if (axis === 'vertical') {
      return anchorPos.y - extents.halfDepth;
    }
    const outsideIsA = zoneB === FRONT_ROW[1] || zoneB === BACK_ROW[1];
    return anchorPos.x + (outsideIsA ? -extents.halfWidth : extents.halfWidth);
  }

  if (axis === 'horizontal') {
    return anchorIsA ? posA.x - extents.halfWidth : posB.x + extents.halfWidth;
  }
  return anchorIsA ? posA.y - extents.halfDepth : posB.y + extents.halfDepth;
}

function pairs(row) {
  const result = [];
  for (let i = 0; i < row.length - 1; i++) {
    result.push([row[i], row[i + 1]]);
  }
  return result;
}

const LEFT_RIGHT_CHECKS = [...pairs(FRONT_ROW), ...pairs(BACK_ROW)];

// Implements Rule 7.4 (positional overlap) under either the FIVB or USAV
// rulebook (see overlapRuleSettings.js), not the reference site's
// per-system logic which testing showed to be inaccurate:
//  - 7.4.1: zones 4/3/2 are the front row, 5/6/1 are the back row
//  - 7.4.2.1 (front/back): each back-row player must stay further from the
//    net than the front-row player in the same column (4/5, 3/6, 2/1)
//  - 7.4.2.2 (left/right): front-row and back-row players must each keep
//    their row's left-to-right order (4-3-2 and 5-6-1)
//  - 7.4.3 judges position by foot contact. FIVB: "level with" is legal,
//    and (per our footprint-extents model above) a player is only out of
//    position once it has moved completely past the other player, not
//    merely when its center has. USAV: strictly closer is required, so a
//    tie is a fault.
//
// `positionsByZone` is `{ zone: { x, y, role } }` for the current on-court
// layout only - callers should exclude any benched player (e.g. someone
// replaced by the Libero) before calling this. The front/back check below
// assumes smaller y = closer to the net (true for today's one team, which
// sits on the y>0 half); a future far-side team (see config.js's
// `zoneWorldPosition(zone, 'far')`, mirrored to y<0) would need its y
// negated back to net-relative "depth" before calling this, since this
// function has no team/side concept of its own.
// Returns an array of { zoneA, zoneB, roleA, roleB, ok, message, axis }.
// `axis` is 'horizontal' for left/right checks, 'vertical' for front/back
// checks - useful for drawing a line along the violated direction.
export function checkOverlap(positionsByZone) {
  const results = [];

  for (const [leftZone, rightZone] of LEFT_RIGHT_CHECKS) {
    const left = positionsByZone[leftZone];
    const right = positionsByZone[rightZone];
    const ok = left.x <= right.x + toleranceX();
    results.push({
      zoneA: leftZone,
      zoneB: rightZone,
      roleA: left.role,
      roleB: right.role,
      ok,
      axis: 'horizontal',
      message: ok
        ? `Zone ${leftZone} (${left.role}) is left of zone ${rightZone} (${right.role})`
        : `Overlap: zone ${leftZone} (${left.role}) must stay left of zone ${rightZone} (${right.role})`,
    });
  }

  for (const [frontZone, backZone] of FRONT_BACK_PAIRS) {
    const front = positionsByZone[frontZone];
    const back = positionsByZone[backZone];
    const ok = front.y <= back.y + toleranceY();
    results.push({
      zoneA: frontZone,
      zoneB: backZone,
      roleA: front.role,
      roleB: back.role,
      ok,
      axis: 'vertical',
      message: ok
        ? `Zone ${frontZone} (${front.role}) is ahead of zone ${backZone} (${back.role})`
        : `Overlap: zone ${frontZone} (${front.role}) must stay ahead of zone ${backZone} (${back.role})`,
    });
  }

  return results;
}

// Computes the legal drag range (in x and/or y) for whichever player
// currently occupies `zone`, based on where its row/column neighbors
// currently sit - the same rule pairs checkOverlap uses, just solved for
// "how far can this one player move" instead of "are these two ok".
// Used to clamp dragging so a fault can't be created in the first place,
// rather than only flagging it after the fact. Any side with no
// constraint is left as +-Infinity. Also records the binding pair in its
// canonical [leftZone, rightZone]/[frontZone, backZone] order (e.g.
// `maxXPair`), so callers can draw a boundary line using the exact same
// zoneA/zoneB order checkOverlap uses - anchoring it identically to a
// guide-preview line for the same pair, instead of on the mirrored side.
export function getClampBounds(zone, positionsByZone) {
  const bounds = {
    minX: -Infinity, maxX: Infinity, minY: -Infinity, maxY: Infinity,
    minXPair: null, maxXPair: null, minYPair: null, maxYPair: null,
  };

  for (const pair of LEFT_RIGHT_CHECKS) {
    const [leftZone, rightZone] = pair;
    if (zone === leftZone) {
      const candidate = positionsByZone[rightZone].x + toleranceX();
      if (candidate < bounds.maxX) {
        bounds.maxX = candidate;
        bounds.maxXPair = pair;
      }
    } else if (zone === rightZone) {
      const candidate = positionsByZone[leftZone].x - toleranceX();
      if (candidate > bounds.minX) {
        bounds.minX = candidate;
        bounds.minXPair = pair;
      }
    }
  }

  for (const pair of FRONT_BACK_PAIRS) {
    const [frontZone, backZone] = pair;
    if (zone === frontZone) {
      const candidate = positionsByZone[backZone].y + toleranceY();
      if (candidate < bounds.maxY) {
        bounds.maxY = candidate;
        bounds.maxYPair = pair;
      }
    } else if (zone === backZone) {
      const candidate = positionsByZone[frontZone].y - toleranceY();
      if (candidate > bounds.minY) {
        bounds.minY = candidate;
        bounds.minYPair = pair;
      }
    }
  }

  return bounds;
}

// Displays players, not zone-pair rules: one entry per on-court player,
// ordered clockwise starting at zone 1 (1, 6, 5, 4, 3, 2). Each entry is
// "ok" (no overlap) or lists which other player(s) it's violating with.
// Displays players, not zone-pair rules: one entry per on-court player,
// ordered clockwise starting at zone 1 (1, 6, 5, 4, 3, 2). Each entry is
// "ok" (no overlap) or lists which other player(s) it's violating with.
// Takes the already-computed pairwiseResults (from checkOverlap) to avoid
// recomputing them.
export function summarizeByPlayer(pairwiseResults, positionsByZone) {
  const clockwiseFromZone1 = [1, 6, 5, 4, 3, 2];

  return clockwiseFromZone1.map((zone) => {
    const { role } = positionsByZone[zone];
    const violatingRoles = pairwiseResults
      .filter((result) => !result.ok && (result.zoneA === zone || result.zoneB === zone))
      .map((result) => (result.zoneA === zone ? result.roleB : result.roleA));
    return { zone, role, ok: violatingRoles.length === 0, violatingRoles };
  });
}

