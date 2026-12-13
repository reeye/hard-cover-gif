# Hard Cover GIF

This context describes the barrier-grid animation tool and the sites where people preview and use it.

## Language

**Development site**:
A public preview of Hard Cover GIF used to review the latest changes before release.

**Production site**:
The public released version of Hard Cover GIF intended for users.

**Composite image**:
An image interlaced from the selected source frames, intended to be viewed with its matching **Barrier-grid overlay**.

**Barrier-grid overlay**:
An image of transparent openings and opaque barriers, printed on transparent film and placed over the **Composite image** to reveal the source frames as the overlay moves. It slides for horizontal or vertical **Movement** and extends far enough to cover the selected **Linear movement distance**; it rotates around a fixed center for radial **Movement**.

**Movement**:
The direction the **Barrier-grid overlay** changes alignment over the **Composite image**: Horizontal, Vertical, or Radial.

**Barrier pattern**:
The arrangement of transparent openings and opaque barriers in the **Barrier-grid overlay**.

**Radial pattern**:
A **Barrier pattern** for radial **Movement**, either a **Spiral** or **Multiple rings** arranged around a fixed center.

**Spiral**:
A radial **Barrier pattern** whose frame-order regions follow one continuous path around the fixed center.

**Multiple rings**:
A radial **Barrier pattern** made of distinct concentric bands that reveal the selected frames as the overlay rotates.

**Radial cycle**:
One repetition of the selected frame order in a **Radial pattern**; radial cycles control its density.

**Slice width**:
For a linear pattern, the width in whole pixels of one source frame's slice in the **Composite image**. With _n_ source frames, the overlay's transparent opening is one slice wide and the opaque barrier is (_n_ − 1) slices wide.

**Linear travel cycle**:
One complete linear overlay period that reveals every selected source frame once, in the chosen order.

**Linear movement distance**:
The number of complete **Linear travel cycles** the overlay can travel across the **Composite image**.

**Pattern height**:
The peak-to-peak height in pixels of a Sinus curve or Zigzag **Barrier pattern**.
