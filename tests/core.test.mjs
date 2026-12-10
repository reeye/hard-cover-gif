import {
  createComposite,
  createLinearOverlay,
  createRadialOverlay,
  getCoverLayout,
  getLinearMovementRange,
  getLinearOverlayGeometry,
  getLinearSliceSize,
  getRadialGeometry,
  radialFrameIndex,
} from "../site/js/core.mjs";
import { addPngResolution, getPixelsPerMeter } from "../site/js/png.mjs";
import { decodeGif } from "../site/js/gif.mjs";

function assertPixelsEqual(actual, expected, message) {
  const actualPixels = Array.from(actual);
  if (actualPixels.length !== expected.length || actualPixels.some((value, index) => value !== expected[index])) {
    throw new Error(`${message}\nExpected: ${expected}\nReceived: ${actualPixels}`);
  }
}

function assertThrows(action, ErrorType, message, expectedMessage = "") {
  try {
    action();
  } catch (error) {
    if (error instanceof ErrorType) {
      if (expectedMessage && !error.message.includes(expectedMessage)) {
        throw new Error(`${message}\nExpected error to include: ${expectedMessage}\nReceived: ${error.message}`);
      }
      return;
    }
    throw new Error(`${message}\nExpected ${ErrorType.name}, received ${error.constructor.name}.`);
  }
  throw new Error(`${message}\nExpected ${ErrorType.name} to be thrown.`);
}

const frame = (...colors) => ({
  data: new Uint8ClampedArray(colors.flatMap((color) => [...color, 255])),
});

const first = frame([255, 0, 0], [200, 0, 0], [150, 0, 0], [100, 0, 0]);
const second = frame([0, 255, 0], [0, 200, 0], [0, 150, 0], [0, 100, 0]);
const result = createComposite({
  frames: [first, second],
  width: 4,
  height: 1,
  mode: "linear",
  orientation: "vertical",
  slicePx: 1,
});

assertPixelsEqual(
  result.data,
  [255, 0, 0, 255, 0, 200, 0, 255, 150, 0, 0, 255, 0, 100, 0, 255],
  "Vertical barrier-grid composite alternates one-pixel slices from frames in order.",
);

console.log("Passed: linear composite slice order.");

const overlay = createLinearOverlay({
  width: 24,
  height: 1,
  frameCount: 3,
  slicePx: 2,
  orientation: "vertical",
});

assertPixelsEqual(
  overlay.data.filter((_, index) => index % 4 === 3),
  Array.from({ length: 36 }, (_, index) => [0, 0, 255, 255, 255, 255][index % 6]),
  "Linear overlay masks use whole-pixel openings and barriers for integer slice widths.",
);
if (overlay.width !== 36 || overlay.height !== 1 || overlay.travelPx !== 6 || overlay.alignmentOffset !== 6) {
  throw new Error("Vertical linear overlay uses the centered 1.5x geometry and an integral frame-cycle travel.");
}

const horizontalOverlay = createLinearOverlay({
  width: 2,
  height: 16,
  frameCount: 2,
  slicePx: 2,
  orientation: "horizontal",
});
assertPixelsEqual(
  Array.from({ length: horizontalOverlay.height }, (_, y) => horizontalOverlay.data[(y * horizontalOverlay.width) * 4 + 3]),
  Array.from({ length: 24 }, (_, index) => [0, 0, 255, 255][index % 4]),
  "Horizontal linear overlay masks use whole-pixel slices along the travel axis.",
);
if (horizontalOverlay.width !== 2 || horizontalOverlay.height !== 24
  || horizontalOverlay.travelPx !== 4 || horizontalOverlay.alignmentOffset !== 4) {
  throw new Error("Horizontal linear overlay keeps its perpendicular axis aligned and its sizing integral.");
}

console.log("Passed: integer linear slice masks and both overlay directions.");

const snappedSlices = [
  { sliceWidth: 0.1, slicePx: 1, sliceMm: 0.125 },
  { sliceWidth: 0.56, slicePx: 4, sliceMm: 0.5 },
  { sliceWidth: 0.57, slicePx: 5, sliceMm: 0.625 },
];
for (const expected of snappedSlices) {
  const actual = getLinearSliceSize({
    sliceWidth: expected.sliceWidth,
    sliceUnit: "mm",
    canvasWidth: 800,
    printWidthMm: 100,
  });
  if (actual.slicePx !== expected.slicePx || Math.abs(actual.sliceMm - expected.sliceMm) > Number.EPSILON) {
    throw new Error(`Millimeter slice ${expected.sliceWidth} snaps to ${expected.slicePx} px (${expected.sliceMm} mm).`);
  }
}

const snappedPixelSlice = getLinearSliceSize({
  sliceWidth: 2.6,
  sliceUnit: "px",
  canvasWidth: 800,
  printWidthMm: 100,
});
if (snappedPixelSlice.slicePx !== 3 || snappedPixelSlice.sliceMm !== 0.375) {
  throw new Error("Pixel slice input also resolves to a whole-pixel mask and its actual physical width.");
}
assertThrows(() => getLinearSliceSize({
  sliceWidth: 0.05,
  sliceUnit: "mm",
  canvasWidth: 800,
  printWidthMm: 100,
}), RangeError, "A slice that rounds to zero pixels cannot produce an empty mask.");

assertThrows(() => createComposite({
  frames: [first, second],
  width: 4,
  height: 1,
  mode: "linear",
  slicePx: 1.5,
}), RangeError, "Linear composites reject fractional-pixel slice widths.");
assertThrows(() => createLinearOverlay({
  width: 8,
  height: 1,
  frameCount: 3,
  slicePx: 1.5,
}), RangeError, "Linear overlays reject fractional-pixel slice widths.");

console.log("Passed: linear slice conversion and whole-pixel validation.");

const linearGeometryCases = [
  {
    input: { width: 800, height: 601, orientation: "vertical" },
    expected: { width: 1200, height: 601, alignmentOffset: 200 },
  },
  {
    input: { width: 801, height: 600, orientation: "vertical" },
    expected: { width: 1202, height: 600, alignmentOffset: 200 },
  },
  {
    input: { width: 601, height: 802, orientation: "horizontal" },
    expected: { width: 601, height: 1203, alignmentOffset: 200 },
  },
  {
    input: { width: 600, height: 801, orientation: "horizontal" },
    expected: { width: 600, height: 1202, alignmentOffset: 200 },
  },
];
for (const { input, expected } of linearGeometryCases) {
  const geometry = getLinearOverlayGeometry(input);
  if (geometry.width !== expected.width || geometry.height !== expected.height
    || geometry.alignmentOffset !== expected.alignmentOffset
    || !Number.isInteger(geometry.width) || !Number.isInteger(geometry.height)
    || !Number.isInteger(geometry.alignmentOffset)) {
    throw new Error(`${input.orientation} overlay keeps its perpendicular axis aligned and uses centered integral sizing.`);
  }

  const compositeTravelDimension = input.orientation === "vertical" ? input.width : input.height;
  const overlayTravelDimension = input.orientation === "vertical" ? geometry.width : geometry.height;
  const trailingExtension = overlayTravelDimension - compositeTravelDimension - geometry.alignmentOffset;
  if (Math.abs(overlayTravelDimension - compositeTravelDimension * 1.5) > 0.5
    || !Number.isInteger(trailingExtension)
    || Math.abs(geometry.alignmentOffset - trailingExtension) > 1) {
    throw new Error("Linear overlay is the nearest centered whole-pixel size to 1.5x with balanced integral end extensions.");
  }
}

console.log("Passed: centered 1.5x linear geometry for both directions and odd/even dimensions.");

const reportedSlice = getLinearSliceSize({
  sliceWidth: 20,
  sliceUnit: "mm",
  canvasWidth: 800,
  printWidthMm: 25,
});
const reportedGeometry = getLinearOverlayGeometry({ width: 800, height: 600, orientation: "vertical" });
if (reportedSlice.slicePx !== 640 || reportedGeometry.alignmentOffset !== 200) {
  throw new Error("The large-slice regression scenario keeps the expected 640-pixel slice and 200-pixel margin.");
}
assertThrows(() => getLinearMovementRange({
  alignmentOffset: reportedGeometry.alignmentOffset,
  frameCount: 2,
  slicePx: reportedSlice.slicePx,
}), RangeError, "A full cycle larger than the fixed overlay margin is rejected.", "Reduce the slice width");
assertThrows(() => createLinearOverlay({
  width: 800,
  height: 600,
  frameCount: 2,
  slicePx: reportedSlice.slicePx,
}), RangeError, "An oversized full-cycle overlay cannot be generated.", "Reduce the slice width");

const coverWidth = 800;
const coverGeometry = getLinearOverlayGeometry({ width: coverWidth, height: 600, orientation: "vertical" });
const boundaryMovement = getLinearMovementRange({
  alignmentOffset: coverGeometry.alignmentOffset,
  frameCount: 2,
  slicePx: 100,
});
if (boundaryMovement.travelPx !== coverGeometry.alignmentOffset
  || boundaryMovement.translationStart !== -200 || boundaryMovement.translationEnd !== 0) {
  throw new Error("A full frame cycle equal to the centered margin remains a valid drag range.");
}
for (let translation = boundaryMovement.translationStart; translation <= boundaryMovement.translationEnd; translation += 0.25) {
  const overlayRight = translation + coverGeometry.width;
  if (translation > 0 || overlayRight < coverWidth) {
    throw new Error("The composite remains covered by the overlay throughout the valid drag range.");
  }
}

console.log("Passed: full-cycle travel validation and coverage at the centered-margin boundary.");

const crop = getCoverLayout({
  sourceWidth: 400,
  sourceHeight: 200,
  targetWidth: 100,
  targetHeight: 100,
  zoom: 1,
  focusX: 1,
  focusY: 0.5,
});
if (crop.drawWidth !== 200 || crop.drawHeight !== 100 || crop.offsetX !== -100 || crop.offsetY !== 0) {
  throw new Error("Shared crop framing covers the canvas and respects the selected focal point.");
}

console.log("Passed: shared freeform crop layout.");

const sectorWidth = (2 * Math.PI) / (2 * 4);
if (radialFrameIndex(0.01, 2, 4) !== 0 || radialFrameIndex(sectorWidth + 0.01, 2, 4) !== 1) {
  throw new Error("Radial sectors reveal source frames in order as the overlay rotates.");
}
if (radialFrameIndex(2 * sectorWidth + 0.01, 2, 4) !== 0) {
  throw new Error("Radial sectors repeat after one full selected-frame sequence.");
}

const radialGeometry = getRadialGeometry({ side: 800, frameCount: 2, radialCycles: 48 });
if (radialGeometry.overlaySide !== 1132 || radialGeometry.totalSectors !== 96 || radialGeometry.alignmentOffset !== 166) {
  throw new Error("Radial overlay covers the full square during fixed-center rotation.");
}

const radialOverlay = createRadialOverlay({ side: 4, frameCount: 2, radialCycles: 4 });
const alphaAt = (x, y) => radialOverlay.data[(y * radialOverlay.width + x) * 4 + 3];
if (alphaAt(4, 3) !== 0 || alphaAt(2, 3) !== 255) {
  throw new Error("Radial overlay alternates a transparent sector with opaque black sectors.");
}

console.log("Passed: circular radial geometry and overlay.");

const horizontalComposite = createComposite({
  frames: [frame([255, 0, 0], [255, 0, 0], [255, 0, 0], [255, 0, 0]), frame([0, 255, 0], [0, 255, 0], [0, 255, 0], [0, 255, 0])],
  width: 2,
  height: 2,
  mode: "linear",
  orientation: "horizontal",
  slicePx: 1,
});
assertPixelsEqual(
  horizontalComposite.data,
  [255, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 255, 0, 255],
  "Horizontal barrier-grid composite alternates source frames by row.",
);

const solidFrame = (color) => ({ data: new Uint8ClampedArray(Array.from({ length: 5 * 5 }, () => [...color, 255]).flat()) });
const radialComposite = createComposite({
  frames: [solidFrame([255, 0, 0]), solidFrame([0, 255, 0])],
  width: 5,
  height: 5,
  mode: "radial",
  radialCycles: 4,
});
const radialPixel = (x, y) => Array.from(radialComposite.data.subarray((y * 5 + x) * 4, (y * 5 + x) * 4 + 3));
if (radialPixel(2, 2).join(",") !== "255,0,0" || radialPixel(3, 4).join(",") !== "0,255,0") {
  throw new Error("Circular composite assigns source frames to repeating radial sectors.");
}

console.log("Passed: horizontal and radial composite patterns.");

const tinyPng = Uint8Array.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082".match(/../g),
  (byte) => Number.parseInt(byte, 16),
);
const sizedPng = addPngResolution(tinyPng, getPixelsPerMeter(1000, 100));
const pngChunks = [];
for (let offset = 8; offset < sizedPng.length;) {
  const view = new DataView(sizedPng.buffer, sizedPng.byteOffset + offset);
  const length = view.getUint32(0);
  const type = String.fromCharCode(...sizedPng.subarray(offset + 4, offset + 8));
  pngChunks.push({ type, offset, length });
  offset += 12 + length;
}
const physicalScale = pngChunks.find((chunk) => chunk.type === "pHYs");
if (!physicalScale || pngChunks[1]?.type !== "pHYs") {
  throw new Error("PNG export includes physical resolution metadata immediately after its header.");
}
const density = new DataView(sizedPng.buffer, sizedPng.byteOffset + physicalScale.offset + 8);
if (density.getUint32(0) !== 10_000 || density.getUint32(4) !== 10_000 || density.getUint8(8) !== 1) {
  throw new Error("PNG physical resolution preserves the selected print width in millimeters.");
}

console.log("Passed: PNG print-width metadata.");

const twoFrameGif = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
  0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
  0xff, 0x00, 0x00, 0x00, 0xff, 0x00,
  0x21, 0xf9, 0x04, 0x04, 0x05, 0x00, 0x00, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x02, 0x44, 0x01, 0x00,
  0x21, 0xf9, 0x04, 0x04, 0x0a, 0x00, 0x00, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x02, 0x4c, 0x01, 0x00,
  0x3b,
]);
const decodedGif = decodeGif(twoFrameGif);
if (decodedGif.width !== 1 || decodedGif.height !== 1 || decodedGif.frames.length !== 2) {
  throw new Error("Animated GIF import exposes its source frames in order.");
}
assertPixelsEqual(decodedGif.frames[0].data, [255, 0, 0, 255], "GIF frame one retains its red pixel.");
assertPixelsEqual(decodedGif.frames[1].data, [0, 255, 0, 255], "GIF frame two retains its green pixel.");
if (decodedGif.frames[0].delayMs !== 50 || decodedGif.frames[1].delayMs !== 100) {
  throw new Error("Animated GIF frame timing is parsed from each graphics control block.");
}

console.log("Passed: local animated GIF decoding and frame order.");

const lzwGif = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x37, 0x61,
  0x04, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
  0xff, 0x00, 0x00, 0x00, 0xff, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x04, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x03, 0x44, 0x02, 0x05, 0x00,
  0x3b,
]);
const expandedGif = decodeGif(lzwGif);
assertPixelsEqual(
  expandedGif.frames[0].data,
  [255, 0, 0, 255, 0, 255, 0, 255, 0, 255, 0, 255, 255, 0, 0, 255],
  "GIF LZW decoding expands dictionary codes into the correct source pixels.",
);

console.log("Passed: GIF LZW dictionary expansion.");

const transparencyGif = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
  0x02, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
  0xff, 0x00, 0x00, 0x00, 0xff, 0x00,
  0x21, 0xf9, 0x04, 0x04, 0x00, 0x00, 0x00, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x02, 0x04, 0x0a, 0x00,
  0x21, 0xf9, 0x04, 0x01, 0x00, 0x00, 0x00, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x02, 0x44, 0x0a, 0x00,
  0x3b,
]);
const transparentFrames = decodeGif(transparencyGif);
assertPixelsEqual(
  transparentFrames.frames[1].data,
  [255, 0, 0, 255, 0, 255, 0, 255],
  "Transparent GIF pixels preserve the previously composed frame beneath them.",
);

const disposalGif = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
  0x02, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
  0xff, 0x00, 0x00, 0x00, 0xff, 0x00,
  0x21, 0xf9, 0x04, 0x09, 0x00, 0x00, 0x00, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x02, 0x4c, 0x0a, 0x00,
  0x21, 0xf9, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0x02, 0x02, 0x44, 0x01, 0x00,
  0x3b,
]);
const disposedFrames = decodeGif(disposalGif);
assertPixelsEqual(
  disposedFrames.frames[1].data,
  [255, 0, 0, 255, 0, 0, 0, 0],
  "GIF disposal-to-background clears the previous frame before composing the next one.",
);

console.log("Passed: GIF transparency and disposal handling.");
