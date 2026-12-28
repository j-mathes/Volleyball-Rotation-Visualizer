# Rules Reference

Single source of truth for the game rules and visual conventions this
visualizer implements. Check new features/fixes against this doc rather
than re-deriving or guessing.

## Zones & court layout

- 6 zones, numbered 1-6 the way volleyball describes them.
- Front row (nearer the net): 4 (left), 3 (middle), 2 (right)
- Back row: 5 (left), 6 (middle), 1 (right/server)
- Rotation is clockwise: the player in zone N moves to zone N-1 (wrapping
  1 -> 6). See `RotationState.rotate()` / `zoneAfterRotation()` in
  [js/rotation.js](js/rotation.js).

## Starting lineup (Rotation 1)

Counter-clockwise by zone, 1 through 6: **S, OH1, MB2, OP, OH2, MB1**.

| Zone | 1 | 2 | 3 | 4 | 5 | 6 |
|------|---|---|---|---|---|---|
| Role | S | OH1 | MB2 | OP | OH2 | MB1 |

Setter and Opposite are opposite each other (3 zones apart: 1&4, 2&5,
3&6), as are the two Middles and the two Outsides. Defined in
`INITIAL_ZONE_ROLES` in [js/config.js](js/config.js).

## Overlap rules (FIVB Rule 7.4, with a USAV option)

- 7.4.1: zone numbering as above.
- 7.4.2.1: each back-row player must stay further from the net than the
  front-row player in the same column (4/5, 3/6, 2/1).
- 7.4.2.2: front-row and back-row players must each keep their row's
  left-to-right order (4-3-2 and 5-6-1).
- 7.4.3 judges position by foot contact, not a single center point;
  since our player icons have no feet, we treat each circle's edge (or a
  footprint's extents) as the foot boundary. The wording differs by
  rulebook, selectable in Setup ("Overlap Rules") or the right-click
  menu's View section (`js/overlapRuleSettings.js`, default FIVB):
  - **FIVB** (default): "level with" (tied) positions are legal. A player
    is only in violation once its entire footprint has moved completely
    past the other player's - partial overlap (even of the centers) is
    still legal. The tolerance is a full footprint width/depth.
  - **USAV**: keeps the older, stricter wording. The front-row player
    (7.4.3.1) must have part of a foot strictly closer to the center line
    than the back-row player's closest foot; likewise an outside player
    (7.4.3.2) must be strictly closer to the sideline than the center
    player's closest foot. With equal-size footprints this means the
    anchors must be in strict order: no overlap allowance, and dead-even
    is a fault. The check uses a 0.5 px epsilon so the "Lock to Legal"
    clamp can stop just short of a tie.
  - Limitation: each player is one footprint box, so the casebook's
    stride cases (feet "between" a teammate's feet) aren't modeled.
- Implemented in [js/overlap.js](js/overlap.js) and runs automatically
  (no button) any time a player moves. This is grounded directly in the
  rule text above, not derived from the archived reference site
  (`reference/`), which testing showed to be inaccurate.
- The ruleset is a global preference, not stored in saved setups, so a
  setup that is legal under FIVB may show a violation under USAV.

## Libero rules

- Terminology: the Libero **replaces** a player - never "subs" or
  "substitutes."
- The Libero may only replace a **back-row** player (zones 5, 6, 1).
- Only one replacement can be active at a time.
- If a rotation would carry the replaced player into the front row, the
  Libero automatically swaps off *before* the rotation happens. The
  returning player takes the Libero's current court position (not where
  it stood when it was first replaced) and rotates from there.
- The Libero is excluded from the overlap check while on the bench; only
  the current on-court occupant of each zone is checked.
- UI flow: click "Swap In Libero" -> click a highlighted back-row player
  to complete the swap; click "Swap Out Libero" to reverse it.
- Animations must never show 7 players on court at once: the outgoing
  player fully leaves before the incoming one arrives. The Libero waits at
  the sideline spot toward the baseline end of the bench, and the player
  it replaced waits just behind it - spaced past the largest puck's
  diameter so the two never overlap (see `BENCH_POSITION_CLASSIC` /
  `BENCH_POSITION_REPLACED_CLASSIC` / `BENCH_SLOT_GAP` in
  [js/config.js](js/config.js)).
- Manually dragging the benched player onto the court (which would create
  a 7th on-court body) highlights it red as a warning, without blocking
  the drag.

## Visual conventions

- Court colors match the teal free-zone / coral playing-surface look of
  real Taraflex volleyball courts: `--court-bg: #189a94`,
  `--court-fill: #e2836b`.
- Selectable back-row highlight: green (`--player-selectable: #22c55e`),
  chosen for contrast against the coral court.
- Overlap violation / bench-overflow warning: red
  (`--player-overlap: #e74c3c`).
