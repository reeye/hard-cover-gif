# Radial spiral and ring geometries

Next iteration #19 replaces equal-angle sector-only radial output with Spiral (default) and Multiple rings. The composite and overlay share one frame-order phase: Spiral keeps it continuous with radius so frame regions follow a continuous path, while Multiple rings quantizes the radial phase into distinct concentric bands and offsets each band's frame order so rotation still reveals successive frames. A radial overlay is a centered disk with radius equal to the composite's corner radius, inside a square PNG of side `ceil(√2 × composite side)`; this is the minimum centered geometry that covers every corner during rotation and is independent of the linear 1.5× sizing rule.

## Considered options

- Equal-angle radial sectors (the previous approach): dropped because wedge-shaped edge barriers become broad and the geometry does not provide the requested Spiral and Multiple rings choices.
- Complete concentric rings with no angular phase: rejected because a fully symmetric overlay would not change when rotated.
