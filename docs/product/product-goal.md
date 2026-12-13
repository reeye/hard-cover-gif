# Product goal: Hard Cover GIF

## Vision
A web tool that lets anyone create barrier-grid animations, hosted as a GitHub Pages site.

## Intended users
- People who want to create barrier-grid (scanimation-style) animations without specialized software.

## Problem
Creating barrier-grid animations requires interlacing frames and producing a matching barrier grid by hand or with niche tools.

## Desired outcome
Users can preview the barrier-grid effect in a browser and download two print-faithful PNG images: a composite image made from selected frames and its matching barrier-grid overlay, intended for printing on transparent film. For linear movement, the overlay is centered, at least 1.5× the composite dimension along the movement axis, and extends farther when needed to cover the user's selected travel distance; for radial movement, it is only large enough to cover the composite corners through a full rotation. Users select 2–4 frames from individually uploaded still images or an animated GIF.

## Scope
- Browser-based tool for creating barrier-grid animations.
- Users can provide individually uploaded still images or an animated GIF, then select 2–4 source frames.
- Still-image inputs support PNG, JPEG, and WebP.
- Users can reorder the selected frames before generating the output; GIF frames begin in their original order.
- For linear movement, the output canvas uses the first selected image's aspect ratio and shows that full image; radial movement uses a square canvas. Fit frames with other aspect ratios proportionally into the same canvas, with transparent margins instead of cropping. Show a looping preview of the selected frames, in their chosen order, directly below the frame-selection panel in Source Images.
- Show a still composite made from all selected frames as soon as at least two valid frames are selected, without the barrier overlay. Update it when frame selection, ordering, or relevant generation settings change. After generation, keep the overlay stationary at its initial position; users inspect its effect by dragging only, including touch dragging, without automatic motion.
- Users can download separate lossless PNGs for the composite image and barrier-grid overlay. Preserve their generated pixel dimensions, pixel values, and metadata; do not resample or automatically fit them for printing.
- The composite print width is fixed at 150 mm (150% of the previous 100 mm default); both files use the same physical pixel scale. If either file cannot fit on an A4 page at its intended scale in either portrait or landscape orientation, show a non-blocking warning, keep downloads available, and instruct users to print at actual size (100%), not fit-to-page.
- For linear movement, users set slice width in whole pixels only, with a default of 4 px. With _n_ frames, each transparent opening is one slice wide and each opaque barrier is (_n_ − 1) slices wide.
- Source images are processed in the browser and are not uploaded to a server.
- Movement is selected separately from barrier pattern: Horizontal, Vertical, or Radial. Horizontal and Vertical describe linear overlay travel, with barriers perpendicular to movement. Linear styles are Straight line (default), Sinus curve, Chessboard, and Zigzag; radial styles are Spiral (default) and Multiple rings. Horizontal movement is the default, preserving the previous vertical-barrier orientation.
- For linear movement, users choose a whole number of complete movement cycles (1 by default). Keep the overlay at least 1.5× the composite dimension along the movement axis, centered with the extra extent split across both ends; extend it farther when the selected travel requires. It matches the composite perpendicular to movement. This sizing rule does not apply to radial movement.
- Radial mode uses the same source-frame workflow and two PNG downloads as linear mode, with a square composite and an overlay that rotates around a fixed center. Size the radial overlay only as needed to cover the composite corners through a full rotation.
- Spiral uses a continuous path around the center; Multiple rings uses distinct concentric bands. Retain the 8–128 radial-cycle control (48 default) as density and use matching selected-frame phase in the composite and overlay. Radial overlays use the minimum centered disk that covers the composite corners, independent of linear sizing.
- The overlay uses black opaque barriers with transparent openings; users do not choose a barrier color.
- The existing Sinus curve and Zigzag patterns expose a shared peak-to-peak height control in pixels. Other wave and sawtooth styles remain deferred.
- The barrier-grid overlay is intended to be printed on transparent film and aligned over the composite image.
- The site includes printing instructions for transparent film and preserving output scale.
- The interface uses light neutral surfaces, dark readable text, and one muted blue-gray accent; retain serif headings and remove decorative oval art and playful or filler copy.
- The core workflow supports desktop and mobile browsers, including touch interaction for the preview.
- Hosted as a GitHub Pages site.

## Constraints
- Hosted on GitHub Pages (static site).

## Acceptance criteria
1. The tool is reachable on a GitHub Pages URL for this repository.
2. A user can create a barrier-grid animation with the tool.

## Decisions
This table preserves the decision history; later entries update earlier details where the scope has changed.
| Date | Decision | Source |
| --- | --- | --- |
| 2026-11-11 | Product is a tool to create barrier-grid animations, hosted as a GitHub Page. | Initial task request |
| 2026-12-08 | Product scope is exclusively barrier-grid animation. | User clarification |
| 2026-12-08 | Users can provide multiple still images or an animated GIF as source frames. | User clarification |
| 2026-12-08 | GIF frames retain their original order, and users select 2–4 frames from either GIF or still-image input. | User clarification |
| 2026-12-08 | The tool provides a browser preview and downloadable interlaced artwork/barrier-grid pair. | User clarification |
| 2026-12-08 | The output pair is a composite image and a matching overlay intended for printing on transparent film. | User clarification |
| 2026-12-08 | Both outputs are PNGs; for linear movement, the overlay is larger than the composite along its movement axis. | User clarification |
| 2026-12-08 | The browser preview simulates the effect by moving the overlay across the composite image. | User clarification |
| 2026-12-08 | Users can choose vertical or horizontal barrier lines. | User clarification; clarified as horizontal/vertical Movement by issue #19 |
| 2026-12-08 | Chessboard, wave, and sawtooth patterns are deferred beyond the MVP. | User clarification; superseded for the linear styles listed by issue #19 |
| 2026-12-08 | Slice width is adjustable in millimeters or pixels; in straight-line mode, transparent openings are one slice wide and barriers are (_n_ − 1) slices wide. | User clarification |
| 2026-12-08 | Users can reorder selected frames; GIF frames begin in original order. | User clarification |
| 2026-12-08 | Users can crop and position selected frames on a shared output canvas. | User clarification |
| 2026-12-08 | A single shared crop and position applies to all selected frames. | User clarification |
| 2026-12-08 | Users can set a physical print width, with both outputs kept at the same scale. | User clarification |
| 2026-12-08 | Print width is set in millimeters; slice width accepts millimeters or pixels. | User clarification |
| 2026-12-08 | Source images remain on the user's device and are processed in the browser. | User clarification |
| 2026-12-08 | The preview makes one automatic pass, then users can drag the overlay to inspect the result. | User clarification (superseded by #21) |
| 2026-12-10 | Show a still interlaced composite as soon as at least two valid frames are selected; after generation, keep the overlay stationary until it is dragged (including touch). | Follow-up #19 / #21 |
| 2026-12-08 | Overlay dragging is constrained to its movement axis. | User clarification |
| 2026-12-08 | Overlay dragging is continuous and does not snap to frame positions. | User clarification |
| 2026-12-08 | Print width has an editable default of 100 mm. | User clarification |
| 2026-12-08 | Vertical is the default line orientation; horizontal is also available. | User clarification |
| 2026-12-08 | Still-image inputs support PNG, JPEG, and WebP. | User clarification |
| 2026-12-08 | Crop aspect ratio is freeform and shared across selected frames. | User clarification |
| 2026-12-08 | Barrier lines are black, with transparent openings and no color control. | User clarification |
| 2026-12-08 | The circular pattern with fixed-center rotation is included in the MVP. | User clarification |
| 2026-12-08 | Circular mode uses a radial spoke/sector pattern rotating around the center. | User clarification; radial geometry superseded by #22 |
| 2026-12-08 | Circular mode shares the same inputs and downloads, uses a square composite, and has an overlay extending beyond all sides. | User clarification; refined by #19/#22 |
| 2026-12-08 | Circular preview rotates once, then allows continuous user dragging around the center. | User clarification (superseded by #21) |
| 2026-12-08 | Circular mode uses equal-angle radial sectors in selected-frame order, with density controlled by 8–128 radial cycles (default 48); linear slice width does not apply. | MVP decision #14; geometry superseded by #19/#22 |
| 2026-12-08 | Printing instructions and desktop/mobile workflow support are included. | User clarification |
| 2026-12-10 | Keep the app static on GitHub Pages and process source images in the browser without uploading them to a server. | #19 |
| 2026-12-10 | Use a neutral minimalist interface with light neutral surfaces, dark text, one muted blue-gray accent, retained serif headings, no decorative oval art, and concise task-focused copy. | #19 |
| 2026-12-10 | Default the shared canvas to the first selected image's aspect ratio and show that whole image; fit mismatched frames with transparent margins while retaining shared manual crop and position controls. | #19 |
| 2026-12-10 | Show a still composite as soon as at least two valid frames are ready; keep the generated overlay stationary until the user drags it, with no autonomous movement. | #19 |
| 2026-12-10 | Separate movement (Horizontal, Vertical, Radial) from barrier style; linear styles are Straight line, Sinus curve, Chessboard, and Zigzag, while radial styles are Spiral and Multiple rings. | #19 |
| 2026-12-10 | Keep linear slice and canvas geometry in whole pixels, round millimeter slice conversion to the nearest pixel and show the resulting size, and center a 1.5× linear overlay along the movement axis; radial overlays are sized only to cover the composite corners through rotation. | #19 |
| 2026-12-10 | Keep the composite and overlay as separate print-faithful PNGs at the same intended physical scale without resampling or A4 fitting; warn non-blockingly when either cannot fit A4 in either orientation and instruct printing at actual size (100%). | #19 |
| 2026-12-10 | Implement radial Spiral and Multiple rings with matching selected-frame phase, 8–128 density cycles (48 default), and a minimum centered corner-covering disk; radial sizing is independent of linear 1.5× sizing. | #22 |
| 2026-12-13 | Default GIF selection to the first, one-third, and two-thirds frames (for example, frames 1, 5, and 9 of a 12-frame GIF). | #39 |
| 2026-12-13 | Replace the crop step with a looping selected-frame preview in Source Images; fit every frame into a canvas based on the first selected image, without user crop controls. | #37 |
| 2026-12-13 | Fix the composite print width at 150 mm, based on 150% of the former 100 mm default, and use pixel-only slice widths (4 px default). | #36, #42 |
| 2026-12-13 | Let users choose complete linear movement cycles; enlarge the overlay beyond its 1.5× minimum when needed to cover the requested travel. | #44 |
| 2026-12-13 | Expose a pixel-based peak-to-peak height control for the existing Sinus curve and Zigzag patterns. | #40 |
| 2026-12-13 | Update the app mark to show two offset barrier-grid miniatures and remove the header's local-device notice. | #35, #45 |

## Change log
| Date | Change | Source |
| --- | --- | --- |
| 2026-11-11 | Initial version of the product goal. | Initial task request |
| 2026-12-08 | Clarified that the product is exclusively for barrier-grid animation. | User clarification |
| 2026-12-08 | Added animated GIF as a supported source alongside still images. | User clarification |
| 2026-12-08 | Added user selection of 2–4 source frames, preserving GIF frame order. | User clarification |
| 2026-12-08 | Added a browser preview and downloadable output pair to the MVP goal. | User clarification |
| 2026-12-08 | Specified the two outputs as a composite image and transparent-film overlay. | User clarification |
| 2026-12-08 | Set PNG as the download format for both outputs and specified the overlay's larger movement-axis dimensions. | User clarification |
| 2026-12-08 | Defined the browser preview as a moving-overlay simulation. | User clarification |
| 2026-12-08 | Added vertical and horizontal barrier-line orientations. | User clarification |
| 2026-12-08 | Deferred chessboard, wave, and sawtooth patterns beyond the MVP. | User clarification |
| 2026-12-08 | Added a circular fixed-center rotation pattern to the MVP. | User clarification |
| 2026-12-08 | Defined circular mode as a radial spoke/sector pattern. | User clarification |
| 2026-12-08 | Specified circular mode's square composite, perimeter extension, shared workflow, and one-turn preview. | User clarification |
| 2026-12-08 | Resolved circular radial sector geometry and density control in #14. | MVP decision #14; geometry superseded by next-iteration issue #19 and issue #22 |
| 2026-12-08 | Added print instructions and desktop/mobile support, including touch preview dragging. | User clarification |
| 2026-12-08 | Added an adjustable slice-width control. | User clarification |
| 2026-12-08 | Added editable ordering for selected frames while preserving GIF order as the initial sequence. | User clarification |
| 2026-12-08 | Added a crop/position step for the selected frames. | User clarification |
| 2026-12-08 | Made crop and position shared across the selected frames. | User clarification |
| 2026-12-08 | Added print-width control and consistent physical scale for both output images. | User clarification |
| 2026-12-08 | Specified millimeters for print width and millimeters or pixels for slice width. | User clarification |
| 2026-12-08 | Specified browser-local image processing with no server upload. | User clarification |
| 2026-12-08 | Replaced looping preview with one pass followed by user-controlled dragging. | User clarification |
| 2026-12-08 | Constrained preview dragging to the axis perpendicular to the barrier lines. | User clarification |
| 2026-12-08 | Made post-preview overlay dragging continuous rather than snapping to frame positions. | User clarification |
| 2026-12-08 | Added an editable default print width of 100 mm. | User clarification |
| 2026-12-08 | Set vertical as the default orientation, added PNG/JPEG/WebP still inputs, and specified freeform shared cropping. | User clarification |
| 2026-12-08 | Specified black opaque barriers and transparent openings without a color picker. | User clarification |
| 2026-12-10 | Updated the current scope and added the confirmed next-iteration decisions from #19 while retaining earlier decision history. | #19 |
| 2026-12-10 | Replaced the old equal-angle sector geometry with Spiral and Multiple rings radial patterns. | #22 |
| 2026-12-13 | Added the issues #35–#45 updates for GIF defaults, source preview, fixed print sizing, pixel slices, linear travel distance, pattern height, demo artwork, radial overlay shape, and app icon. | #35–#45 |
