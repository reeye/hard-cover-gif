# Browser checks: static preview and drag-only motion (#21)

There is no browser automation harness in this repository. Serve `site/` as static files (or use the deployed GitHub Pages app) and run these checks in a desktop browser and a touch-capable browser or device.

1. On a fresh load, confirm the preview section is hidden. Select two distinct still images (then repeat with frames from a multi-frame GIF) and confirm a static interlaced composite appears before generation, with no barrier overlay. Select a third and fourth frame, then reorder and deselect frames; confirm the preview reflects the selected frame count and order. With fewer than two selected, confirm it hides; selecting a second frame makes it reappear. On first selection, confirm the first frame sets the canvas aspect ratio and mismatched frames fit with transparent margins.
2. Change the shared crop/position, output dimensions, Movement (Horizontal, Vertical, Radial), each of the four linear Barrier patterns, slice width/unit, and radial cycles. Confirm each relevant change refreshes the static preview. Enter an invalid setting and confirm the preview reports that it is unavailable; restore a valid value and confirm the preview returns.
3. Generate the overlay and confirm it is at its initial position. Wait several seconds and verify it does not move. Confirm there is no Replay control. Arrow keys and a click/tap without a drag must not move the overlay; mouse drag and touch drag must move it continuously along the selected linear axis or around the radial center.
4. Repeat generation with reduced motion enabled. Confirm there is still no automatic movement and result navigation does not smooth-scroll. Verify the composite and overlay downloads remain available after generation.
5. Use settings that make either PNG exceed A4 in both orientations. Confirm a non-blocking warning identifies the oversized output, both downloads stay enabled, and instructions say to use actual size/100% rather than fit-to-page. Confirm settings that fit A4 clear the warning.

Until #22 is integrated, Radial continues to use the existing equal-angle sector composite and overlay with radial-cycle density.
