# Product goal: Hard Cover GIF

## Vision
A web tool that lets anyone create barrier-grid animations, hosted as a GitHub Pages site.

## Intended users
- People who want to create barrier-grid (scanimation-style) animations without specialized software.

## Problem
Creating barrier-grid animations requires interlacing frames and producing a matching barrier grid by hand or with niche tools.

## Desired outcome
Users can preview the barrier-grid effect in a browser and download two PNG images: a composite image made from selected frames and a barrier-grid overlay intended for printing on transparent film. For horizontal or vertical movement, the overlay extends along its movement axis; for radial movement, it is sized to cover the composite corners through a full rotation. Users select 2–4 frames from individually uploaded still images or an animated GIF.

## Scope
- Browser-based tool for creating barrier-grid animations.
- Users can provide individually uploaded still images or an animated GIF, then select 2–4 source frames.
- Still-image inputs support PNG, JPEG, and WebP.
- Users can reorder the selected frames before generating the output; GIF frames begin in their original order.
- Users can freely choose the crop aspect ratio and crop/position the selected frames on a shared output canvas; the same crop and position apply to every selected frame.
- After generation, the preview moves the virtual overlay once, then stops; users can drag it continuously for further inspection. Horizontal and vertical movement follows its movement axis; radial movement makes one full rotation and can then be dragged around the center.
- Users can download two PNG images: the composite image and a matching barrier-grid overlay sized for its movement.
- Users can set the composite image's intended print width in millimeters; the editable default is 100 mm. The overlay is generated at the same physical scale.
- For straight-line patterns, users can adjust slice width in millimeters or pixels, with a default value. With _n_ frames, each transparent opening is one slice wide and each opaque barrier is (_n_ − 1) slices wide.
- Source images are processed in the browser and are not uploaded to a server.
- Movement (Horizontal, Vertical, or Radial) is separate from the Barrier pattern. Linear patterns are Straight line, Sinus curve, Chessboard, and Zigzag; radial patterns are Spiral (default) and Multiple rings. Horizontal movement, which uses vertical barrier lines, is the default.
- Radial movement uses a square composite canvas and an overlay that covers its corners through a full rotation; it uses the same source-frame workflow and two PNG downloads as linear movement.
- The radial overlay can use one continuous Spiral path or Multiple concentric rings; radial density repeats the selected frames in order, and neither linear slice width nor linear overlay sizing applies.
- Linear overlays are 1.5× the composite dimension along the movement axis, centered with the additional extent split between both ends; this ratio does not apply to radial movement.
- The overlay uses black opaque barriers with transparent openings; users do not choose a barrier color.
- Other barrier patterns beyond the listed linear and radial styles are deferred beyond the MVP.
- The barrier-grid overlay is intended to be printed on transparent film and aligned over the composite image.
- The site includes printing instructions for transparent film and preserving output scale.
- The core workflow supports desktop and mobile browsers, including touch interaction for the preview.
- Hosted as a GitHub Pages site.

## Constraints
- Hosted on GitHub Pages (static site).

## Acceptance criteria
1. The tool is reachable on a GitHub Pages URL for this repository.
2. A user can create a barrier-grid animation with the tool.

## Decisions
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
| 2026-12-08 | The preview makes one automatic pass, then users can drag the overlay to inspect the result. | User clarification |
| 2026-12-08 | Overlay dragging is constrained to its movement axis. | User clarification |
| 2026-12-08 | Overlay dragging is continuous and does not snap to frame positions. | User clarification |
| 2026-12-08 | Print width has an editable default of 100 mm. | User clarification |
| 2026-12-08 | Vertical is the default line orientation; horizontal is also available. | User clarification |
| 2026-12-08 | Still-image inputs support PNG, JPEG, and WebP. | User clarification |
| 2026-12-08 | Crop aspect ratio is freeform and shared across selected frames. | User clarification |
| 2026-12-08 | Barrier lines are black, with transparent openings and no color control. | User clarification |
| 2026-12-08 | The circular pattern with fixed-center rotation is included in the MVP. | User clarification |
| 2026-12-08 | Circular mode uses a radial spoke/sector pattern rotating around the center. | User clarification; superseded by next-iteration issue #19 |
| 2026-12-08 | Circular mode shares the same inputs and downloads, uses a square composite, and has an overlay extending beyond all sides. | User clarification; superseded by next-iteration issue #19 |
| 2026-12-08 | Circular preview rotates once, then allows continuous user dragging around the center. | User clarification; terminology updated by next-iteration issue #19 |
| 2026-12-08 | Circular mode uses equal-angle radial sectors in selected-frame order, with density controlled by 8–128 radial cycles (default 48); linear slice width does not apply. | MVP decision #14; geometry superseded by next-iteration issue #19 |
| 2026-12-08 | Printing instructions and desktop/mobile workflow support are included. | User clarification |
| 2026-12-10 | Movement (Horizontal, Vertical, Radial) is separate from Barrier pattern; the listed linear and radial styles are defined by next-iteration issue #19. | Parent issue #19 |
| 2026-12-10 | Linear overlays use a centered 1.5× movement-axis dimension; radial overlays are sized only to cover composite corners during a full rotation. | Parent issue #19 |
| 2026-12-10 | Radial Barrier patterns are Spiral (default) and Multiple rings, replacing the equal-angle sector geometry. | Issue #22 |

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
| 2026-12-10 | Separated Movement from Barrier pattern and replaced the old circular sector scope with the next-iteration radial geometries. | Parent issue #19; issue #22 |
