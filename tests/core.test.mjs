import {
  createComposite,
  createCompositeCacheKey,
  createLinearOverlay,
  createRadialOverlay,
  getAspectRatioCanvasDimensions,
  getCoverLayout,
  getLinearGeometry,
  getLinearMovementRange,
  getLinearOverlayGeometry,
  getLinearPatternHeight,
  getLinearSliceSize,
  getContainLayout,
  getRadialGeometry,
  radialFrameIndex,
} from "../site/js/core.mjs";
import {
  addPngResolution,
  fitsOnA4,
  getPixelsPerMeter,
  getPrintDimensions,
} from "../site/js/png.mjs";
import { decodeGif, getDefaultGifFrameIndices } from "../site/js/gif.mjs";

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

function assertBytesEqual(actual, expected, message) {
  if (actual.length !== expected.length || actual.some((value, index) => value !== expected[index])) {
    throw new Error(message);
  }
}

function readPngChunks(bytes) {
  const chunks = [];
  for (let offset = 8; offset < bytes.length;) {
    if (offset + 12 > bytes.length) {
      throw new Error("PNG contains an incomplete chunk in the test fixture.");
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, bytes.length - offset);
    const length = view.getUint32(0);
    const chunkEnd = offset + 12 + length;
    if (chunkEnd > bytes.length) {
      throw new Error("PNG contains an incomplete chunk in the test fixture.");
    }
    chunks.push({
      type: String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)),
      data: bytes.slice(offset + 8, offset + 8 + length),
      bytes: bytes.slice(offset, chunkEnd),
    });
    offset = chunkEnd;
  }
  return chunks;
}

function getPngDimensions(chunks) {
  const header = chunks.find(({ type }) => type === "IHDR");
  if (!header || header.data.length !== 13) {
    throw new Error("PNG is missing a valid image header in the test fixture.");
  }
  const dimensions = new DataView(header.data.buffer, header.data.byteOffset, header.data.byteLength);
  return { width: dimensions.getUint32(0), height: dimensions.getUint32(4) };
}

const frame = (...colors) => ({
  data: new Uint8ClampedArray(colors.flatMap((color) => [...color, 255])),
});
const solidFrame = (color, side = 5) => ({
  data: new Uint8ClampedArray(Array.from({ length: side * side }, () => [...color, 255]).flat()),
});

const first = frame([255, 0, 0], [200, 0, 0], [150, 0, 0], [100, 0, 0]);
const second = frame([0, 255, 0], [0, 200, 0], [0, 150, 0], [0, 100, 0]);
const result = createComposite({
  frames: [first, second],
  width: 4,
  height: 1,
  mode: "linear",
  movement: "horizontal",
  slicePx: 1,
});

assertPixelsEqual(
  result.data,
  [255, 0, 0, 255, 0, 200, 0, 255, 150, 0, 0, 255, 0, 100, 0, 255],
  "Horizontal movement interlaces vertical barrier lines in one-pixel slices.",
);

console.log("Passed: linear composite slice order.");

const blue = frame([0, 0, 255], [0, 0, 255], [0, 0, 255], [0, 0, 255]);
const yellow = frame([255, 255, 0], [255, 255, 0], [255, 255, 0], [255, 255, 0]);
const fourFrameComposite = createComposite({
  frames: [first, second, blue, yellow],
  width: 4,
  height: 1,
  mode: "linear",
  movement: "horizontal",
  barrierPattern: "straight",
  slicePx: 1,
});
assertPixelsEqual(
  fourFrameComposite.data,
  [255, 0, 0, 255, 0, 200, 0, 255, 0, 0, 255, 255, 255, 255, 0, 255],
  "Static composite interlaces all four selected source frames in order.",
);

console.log("Passed: composite includes every selected frame.");

const overlay = createLinearOverlay({
  width: 12,
  height: 1,
  frameCount: 3,
  slicePx: 1,
  movement: "horizontal",
});

assertPixelsEqual(
  overlay.data.filter((_, index) => index % 4 === 3),
  Array.from({ length: 18 }, (_, index) => [0, 255, 255][index % 3]),
  "Linear overlay uses whole-pixel openings and barriers for integer slice widths.",
);
if (overlay.width !== 18 || overlay.height !== 1 || overlay.travelPx !== 3 || overlay.alignmentOffset !== 3) {
  throw new Error("Horizontal movement overlay uses the centered 1.5x geometry and an integral frame-cycle travel.");
}

const horizontalOverlay = createLinearOverlay({
  width: 2,
  height: 16,
  frameCount: 2,
  slicePx: 2,
  movement: "vertical",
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

console.log("Passed: integer linear slice masks in both movement directions.");

function solidImageFrame(width, height, color) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data.set([...color, 255], offset);
  }
  return { data };
}

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

const patternFrameColors = [[12, 34, 56], [210, 180, 90]];
const baseLinearPatterns = {
  straight: {
    horizontal: ["0101", "0101", "0101", "0101"],
    vertical: ["0000", "1111", "0000", "1111"],
  },
  sinus: {
    horizontal: ["1010", "1010", "0101", "0101"],
    vertical: ["1100", "0011", "1100", "0011"],
  },
  chessboard: {
    horizontal: ["0101", "1010", "0101", "1010"],
    vertical: ["0101", "1010", "0101", "1010"],
  },
  zigzag: {
    horizontal: ["0101", "1010", "1010", "0101"],
    vertical: ["0110", "1001", "0110", "1001"],
  },
};

for (const [barrierPattern, expectedByMovement] of Object.entries(baseLinearPatterns)) {
  for (const [movement, baseRows] of Object.entries(expectedByMovement)) {
    const width = movement === "horizontal" ? 8 : 4;
    const height = movement === "vertical" ? 8 : 4;
    const expectedRows = movement === "horizontal"
      ? baseRows.map((row) => row.repeat(2))
      : [...baseRows, ...baseRows];
    const expectedGrid = expectedRows.map((row) => Array.from(row, Number));
    const frames = patternFrameColors.map((color) => solidImageFrame(width, height, color));
    const expectedComposite = expectedGrid.flatMap((row) => row.flatMap((frameIndex) => [
      ...patternFrameColors[frameIndex],
      255,
    ]));
    const composite = createComposite({
      frames,
      width,
      height,
      mode: "linear",
      movement,
      barrierPattern,
      slicePx: 1,
    });
    assertPixelsEqual(
      composite.data,
      expectedComposite,
      barrierPattern + " composite follows " + movement + " movement and selected-frame order.",
    );

    const overlay = createLinearOverlay({
      width,
      height,
      frameCount: frames.length,
      slicePx: 1,
      movement,
      barrierPattern,
    });
    const geometry = getLinearGeometry({ width, height, frameCount: frames.length, slicePx: 1, movement });
    const expectedOverlayWidth = movement === "horizontal" ? 12 : width;
    const expectedOverlayHeight = movement === "vertical" ? 12 : height;
    if (overlay.width !== expectedOverlayWidth || overlay.height !== expectedOverlayHeight
      || overlay.travelPx !== 2 || overlay.alignmentOffset !== 2
      || geometry.overlayWidth !== overlay.width || geometry.overlayHeight !== overlay.height) {
      throw new Error(barrierPattern + " overlay extends along " + movement + " movement and stays centered.");
    }

    const expectedAlpha = [];
    for (let y = 0; y < overlay.height; y += 1) {
      for (let x = 0; x < overlay.width; x += 1) {
        const alongCoordinate = movement === "horizontal" ? x : y;
        const framePosition = modulo(alongCoordinate - overlay.alignmentOffset, frames.length);
        const frameIndex = movement === "horizontal"
          ? expectedGrid[y][framePosition]
          : expectedGrid[framePosition][x];
        expectedAlpha.push(frameIndex === 0 ? 0 : 255);
      }
    }
    const actualAlpha = Array.from({ length: overlay.width * overlay.height }, (_, index) => overlay.data[index * 4 + 3]);
    assertPixelsEqual(
      actualAlpha,
      expectedAlpha,
      barrierPattern + " overlay alpha matches its " + movement + " composite geometry.",
    );
    for (let offset = 0; offset < overlay.data.length; offset += 4) {
      if (overlay.data[offset] !== 0 || overlay.data[offset + 1] !== 0 || overlay.data[offset + 2] !== 0) {
        throw new Error(barrierPattern + " overlay barriers are black for " + movement + " movement.");
      }
    }
  }
}

console.log("Passed: straight, sinus, chessboard, and zigzag geometry in both movement directions.");

const waveHeightCases = [
  { pattern: "sinus", rows: ["1010", "1010", "0101", "0101"] },
  { pattern: "zigzag", rows: ["0101", "1010", "1010", "0101"] },
];
for (const { pattern, rows } of waveHeightCases) {
  const expectedGrid = rows.map((row) => Array.from(row, Number));
  const frames = patternFrameColors.map((color) => solidImageFrame(4, 4, color));
  const composite = createComposite({
    frames,
    width: 4,
    height: 4,
    mode: "linear",
    movement: "horizontal",
    barrierPattern: pattern,
    slicePx: 1,
    patternHeightPx: 2,
  });
  const actualGrid = Array.from({ length: 4 }, (_, y) => Array.from({ length: 4 }, (_, x) => {
    const offset = (y * 4 + x) * 4;
    return composite.data[offset] === patternFrameColors[0][0] ? 0 : 1;
  }));
  assertPixelsEqual(actualGrid.flat(), expectedGrid.flat(), `${pattern} uses its selected two-pixel path height in the composite.`);

  const overlay = createLinearOverlay({
    width: 4,
    height: 4,
    frameCount: 2,
    slicePx: 1,
    movement: "horizontal",
    barrierPattern: pattern,
    patternHeightPx: 2,
  });
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const alpha = overlay.data[(y * overlay.width + x + overlay.alignmentOffset) * 4 + 3];
      if (alpha !== (expectedGrid[y][x] === 0 ? 0 : 255)) {
        throw new Error(`${pattern} overlay openings align with the configured composite path height.`);
      }
    }
  }
}
console.log("Passed: sinus and zigzag pattern height aligns between composite and overlay.");

if (getLinearPatternHeight({ barrierPattern: "straight", patternHeightPx: Number.NaN }) !== null
  || getLinearPatternHeight({ barrierPattern: "chessboard", patternHeightPx: -1 }) !== null
  || getLinearPatternHeight({ barrierPattern: "sinus", patternHeightPx: 20 }) !== 20
  || getLinearPatternHeight({ barrierPattern: "zigzag", patternHeightPx: 40 }) !== 40) {
  throw new Error("Only sinus and zigzag patterns use their configured height.");
}
assertThrows(
  () => getLinearPatternHeight({ barrierPattern: "sinus", patternHeightPx: Number.NaN }),
  RangeError,
  "An invalid height cannot be used by a height-controlled pattern.",
);
console.log("Passed: hidden pattern heights are ignored unless that pattern uses them.");

const selectedOrderColors = [[0, 0, 255], [255, 0, 0], [0, 255, 0]];
const selectedOrderFrames = selectedOrderColors.map((color) => solidImageFrame(12, 1, color));
const selectedOrderComposite = createComposite({
  frames: selectedOrderFrames,
  width: 12,
  height: 1,
  mode: "linear",
  movement: "horizontal",
  slicePx: 1,
});
assertPixelsEqual(
  selectedOrderComposite.data,
  Array.from({ length: 12 }, (_, index) => [...selectedOrderColors[index % selectedOrderColors.length], 255]).flat(),
  "Linear composites cycle through frames in the supplied selected-frame order.",
);

for (const slicePx of [1, 4, 20]) {
  if (getLinearSliceSize({ slicePx }).slicePx !== slicePx) {
    throw new Error(`Pixel-only slice width ${slicePx} remains unchanged.`);
  }
}
assertThrows(() => getLinearSliceSize({ slicePx: 1.5 }), RangeError, "Fractional slice widths are not accepted.");
assertThrows(() => getLinearSliceSize({ slicePx: 0 }), RangeError, "A slice width must be at least one pixel.");
assertThrows(() => createComposite({
  frames: [first, second],
  width: 4,
  height: 1,
  mode: "linear",
  movement: "horizontal",
  slicePx: 1.5,
}), RangeError, "Linear composites reject fractional-pixel slice widths.");
assertThrows(() => createLinearOverlay({
  width: 800,
  height: 600,
  frameCount: 2,
  slicePx: 1.5,
  movement: "horizontal",
}), RangeError, "Linear overlays reject fractional-pixel slice widths.");
console.log("Passed: pixel-only slice widths and whole-pixel validation.");

const geometryCases = [
  { width: 800, height: 601, movement: "horizontal", overlayWidth: 1200, overlayHeight: 601, alignmentOffset: 200 },
  { width: 801, height: 600, movement: "horizontal", overlayWidth: 1202, overlayHeight: 600, alignmentOffset: 200 },
  { width: 601, height: 802, movement: "vertical", overlayWidth: 601, overlayHeight: 1203, alignmentOffset: 200 },
  { width: 600, height: 801, movement: "vertical", overlayWidth: 600, overlayHeight: 1202, alignmentOffset: 200 },
];
for (const expected of geometryCases) {
  const geometry = getLinearGeometry({ ...expected, frameCount: 2, slicePx: 1 });
  const compositeTravelDimension = expected.movement === "horizontal" ? expected.width : expected.height;
  const overlayTravelDimension = expected.movement === "horizontal" ? geometry.overlayWidth : geometry.overlayHeight;
  const trailingExtension = overlayTravelDimension - compositeTravelDimension - geometry.alignmentOffset;
  if (geometry.overlayWidth !== expected.overlayWidth || geometry.overlayHeight !== expected.overlayHeight
    || geometry.alignmentOffset !== expected.alignmentOffset
    || !Number.isInteger(geometry.overlayWidth) || !Number.isInteger(geometry.overlayHeight)
    || Math.abs(overlayTravelDimension - compositeTravelDimension * 1.5) > 0.5
    || !Number.isInteger(trailingExtension) || Math.abs(geometry.alignmentOffset - trailingExtension) > 1) {
    throw new Error(expected.movement + " movement keeps 1.5x sizing centered and integral for odd/even dimensions.");
  }
}
console.log("Passed: centered 1.5x movement-axis geometry for both directions and odd/even dimensions.");

const reportedSlice = getLinearSliceSize({ slicePx: 20 });
const reportedOverlay = getLinearOverlayGeometry({ width: 800, height: 600, movement: "horizontal" });
if (reportedSlice.slicePx !== 20 || reportedOverlay.alignmentOffset !== 200) {
  throw new Error("The pixel-only slice width and the default centered overlay margin are preserved.");
}
assertThrows(() => getLinearMovementRange({
  alignmentOffset: reportedOverlay.alignmentOffset,
  frameCount: 2,
  slicePx: 20,
  movementCycles: 11,
}), RangeError, "Movement range rejects a cycle count that exceeds its available overlay margin.", "Reduce the slice width");

const coverWidth = 800;
const boundaryGeometry = getLinearGeometry({
  width: coverWidth,
  height: 600,
  frameCount: 2,
  slicePx: 100,
  movement: "horizontal",
});
if (boundaryGeometry.travelPx !== boundaryGeometry.alignmentOffset
  || boundaryGeometry.translationStart !== -200 || boundaryGeometry.translationEnd !== 0) {
  throw new Error("A full frame cycle equal to the centered margin remains a valid drag range.");
}
for (let translation = boundaryGeometry.translationStart; translation <= boundaryGeometry.translationEnd; translation += 0.25) {
  const overlayRight = translation + boundaryGeometry.overlayWidth;
  if (translation > 0 || overlayRight < coverWidth) {
    throw new Error("The composite remains covered by the overlay throughout the valid drag range.");
  }
}
console.log("Passed: full-cycle travel validation and coverage at the centered-margin boundary.");

const repeatedCyclesGeometry = getLinearGeometry({
  width: 800,
  height: 600,
  frameCount: 2,
  slicePx: 20,
  movementCycles: 11,
  movement: "horizontal",
});
if (repeatedCyclesGeometry.travelPx !== 440
  || repeatedCyclesGeometry.alignmentOffset !== 440
  || repeatedCyclesGeometry.overlayWidth !== 1680
  || repeatedCyclesGeometry.translationStart !== -440
  || repeatedCyclesGeometry.translationEnd !== 0) {
  throw new Error("An eleven-cycle travel choice expands the centered overlay to cover the full requested movement.");
}
for (let translation = repeatedCyclesGeometry.translationStart; translation <= repeatedCyclesGeometry.translationEnd; translation += 37) {
  if (translation > 0 || translation + repeatedCyclesGeometry.overlayWidth < 800) {
    throw new Error("The composite remains covered throughout an extended multi-cycle drag range.");
  }
}
const repeatedVerticalGeometry = getLinearGeometry({
  width: 600,
  height: 800,
  frameCount: 2,
  slicePx: 20,
  movementCycles: 11,
  movement: "vertical",
});
if (repeatedVerticalGeometry.travelPx !== 440
  || repeatedVerticalGeometry.alignmentOffset !== 440
  || repeatedVerticalGeometry.overlayWidth !== 600
  || repeatedVerticalGeometry.overlayHeight !== 1680) {
  throw new Error("Vertical movement uses the same user-selected cycle distance and overlay extension as horizontal movement.");
}
console.log("Passed: user-selected repeated-cycle travel and overlay extension.");

const thumbnailCover = getCoverLayout({
  sourceWidth: 400,
  sourceHeight: 200,
  targetWidth: 100,
  targetHeight: 100,
});
if (thumbnailCover.drawWidth !== 200 || thumbnailCover.drawHeight !== 100
  || thumbnailCover.offsetX !== -50 || thumbnailCover.offsetY !== 0) {
  throw new Error("Cover layout fills a thumbnail with a centered crop.");
}

console.log("Passed: cover layout retained for thumbnails.");

const wideCanvas = getAspectRatioCanvasDimensions({ sourceWidth: 1600, sourceHeight: 800 });
const tallCanvas = getAspectRatioCanvasDimensions({ sourceWidth: 800, sourceHeight: 1600 });
if (wideCanvas.width !== 800 || wideCanvas.height !== 400
  || tallCanvas.width !== 400 || tallCanvas.height !== 800
  || !Number.isInteger(wideCanvas.width) || !Number.isInteger(wideCanvas.height)
  || !Number.isInteger(tallCanvas.width) || !Number.isInteger(tallCanvas.height)) {
  throw new Error("Default canvas dimensions preserve wide and tall source aspect ratios with whole-pixel sizes.");
}

const wideFrameFit = getContainLayout({
  sourceWidth: 1600,
  sourceHeight: 800,
  targetWidth: wideCanvas.width,
  targetHeight: wideCanvas.height,
});
if (wideFrameFit.drawWidth !== wideCanvas.width || wideFrameFit.drawHeight !== wideCanvas.height
  || wideFrameFit.offsetX !== 0 || wideFrameFit.offsetY !== 0) {
  throw new Error("A wide first frame is fully visible on its aspect-matched canvas.");
}

const tallFrameFit = getContainLayout({
  sourceWidth: 800,
  sourceHeight: 1600,
  targetWidth: tallCanvas.width,
  targetHeight: tallCanvas.height,
});
if (tallFrameFit.drawWidth !== tallCanvas.width || tallFrameFit.drawHeight !== tallCanvas.height
  || tallFrameFit.offsetX !== 0 || tallFrameFit.offsetY !== 0) {
  throw new Error("A tall first frame is fully visible on its aspect-matched canvas.");
}

const tallFrameOnWideCanvas = getContainLayout({
  sourceWidth: 400,
  sourceHeight: 800,
  targetWidth: wideCanvas.width,
  targetHeight: wideCanvas.height,
});
if (tallFrameOnWideCanvas.drawWidth !== 200 || tallFrameOnWideCanvas.drawHeight !== 400
  || tallFrameOnWideCanvas.offsetX !== 300 || tallFrameOnWideCanvas.offsetY !== 0) {
  throw new Error("A tall frame on a wide shared canvas is proportionally fit with transparent side margins.");
}

const wideFrameOnTallCanvas = getContainLayout({
  sourceWidth: 800,
  sourceHeight: 400,
  targetWidth: tallCanvas.width,
  targetHeight: tallCanvas.height,
});
if (wideFrameOnTallCanvas.drawWidth !== 400 || wideFrameOnTallCanvas.drawHeight !== 200
  || wideFrameOnTallCanvas.offsetX !== 0 || wideFrameOnTallCanvas.offsetY !== 300) {
  throw new Error("A wide frame on a tall shared canvas is proportionally fit with transparent top and bottom margins.");
}

console.log("Passed: aspect-matched defaults and mixed-aspect frame fitting.");

const radialFrameStepAngle = (2 * Math.PI) / (3 * 2);
for (const geometry of ["spiral", "multiple-rings"]) {
  if (radialFrameIndex(0, 0, 3, 2, geometry) !== 0
    || radialFrameIndex(radialFrameStepAngle, 0, 3, 2, geometry) !== 1
    || radialFrameIndex(2 * radialFrameStepAngle, 0, 3, 2, geometry) !== 2
    || radialFrameIndex(3 * radialFrameStepAngle, 0, 3, 2, geometry) !== 0) {
    throw new Error(`${geometry} radial movement reveals selected frames in order and repeats each frame sequence.`);
  }
  for (const angle of [0.13, 0.87, 2.1]) {
    for (const radius of [0.05, 0.25, 0.6, 0.95]) {
      const currentFrame = radialFrameIndex(angle, radius, 3, 2, geometry);
      const nextFrame = radialFrameIndex(angle + radialFrameStepAngle, radius, 3, 2, geometry);
      if (nextFrame !== (currentFrame + 1) % 3) {
        throw new Error(`${geometry} overlay rotation advances every radial band to the next selected frame.`);
      }
    }
  }
}

const radialPreviewKey = {
  frameIds: ["frame-1", "frame-2"],
  dimensions: { width: 800, height: 800 },
  mode: "radial",
  movement: "radial",
  barrierPattern: "spiral",
  radialGeometry: "spiral",
  slicePx: 0,
  radialCycles: 48,
};
const spiralPreviewKey = createCompositeCacheKey(radialPreviewKey);
const ringsPreviewKey = createCompositeCacheKey({ ...radialPreviewKey, radialGeometry: "multiple-rings" });
if (spiralPreviewKey === ringsPreviewKey) {
  throw new Error("Static composite cache keys distinguish Spiral from Multiple rings.");
}
const sinusPreviewKey = createCompositeCacheKey({
  frameIds: ["frame-1", "frame-2"],
  dimensions: { width: 800, height: 600 },
  mode: "linear",
  movement: "horizontal",
  barrierPattern: "sinus",
  patternHeightPx: 20,
  slicePx: 4,
  radialCycles: 48,
});
const tallerSinusPreviewKey = createCompositeCacheKey({
  frameIds: ["frame-1", "frame-2"],
  dimensions: { width: 800, height: 600 },
  mode: "linear",
  movement: "horizontal",
  barrierPattern: "sinus",
  patternHeightPx: 40,
  slicePx: 4,
  radialCycles: 48,
});
if (sinusPreviewKey === tallerSinusPreviewKey) {
  throw new Error("Static composite cache keys distinguish different sinus pattern heights.");
}
console.log("Passed: barrier geometry and height participate in static preview cache keys.");

const radialGeometries = ["spiral", "multiple-rings"];
if (getRadialGeometry({ side: 8, frameCount: 2, radialCycles: 2 }).geometry !== "spiral"
  || createRadialOverlay({ side: 8, frameCount: 2, radialCycles: 2 }).geometry !== "spiral") {
  throw new Error("Spiral is the default radial geometry.");
}
for (const geometry of radialGeometries) {
  const radialGeometry = getRadialGeometry({ side: 800, frameCount: 2, radialCycles: 48, geometry });
  if (radialGeometry.geometry !== geometry || radialGeometry.overlaySide !== 1132
    || radialGeometry.bandCount !== 96
    || radialGeometry.alignmentOffset !== 166) {
    throw new Error(`${geometry} radial geometry has a centered, full-rotation overlay with one narrow band per frame slice.`);
  }

  for (const side of [8, 257, 800]) {
    const coverage = getRadialGeometry({ side, frameCount: 2, radialCycles: 48, geometry });
    const requiredDiameter = side * Math.SQRT2;
    if (coverage.overlaySide !== Math.ceil(requiredDiameter) || coverage.radius !== side / Math.SQRT2
      || coverage.overlaySide - requiredDiameter >= 1) {
      throw new Error(`${geometry} radial overlay is only as large as needed to cover the composite corners.`);
    }
    for (const x of [0, side - 1]) {
      for (const y of [0, side - 1]) {
        const cornerRadius = Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2);
        if (cornerRadius > coverage.radius) {
          throw new Error(`${geometry} radial overlay covers every composite corner throughout a full turn.`);
        }
      }
    }
  }
}

console.log("Passed: radial frame order and minimum full-rotation coverage for both geometries.");

for (const geometry of radialGeometries) {
  const circle = createRadialOverlay({ side: 8, frameCount: 2, radialCycles: 2, radialGeometry: geometry });
  const center = circle.width / 2;
  const radiusSquared = circle.radius * circle.radius;
  for (let y = 0; y < circle.height; y += 1) {
    for (let x = 0; x < circle.width; x += 1) {
      const deltaX = x + 0.5 - center;
      const deltaY = y + 0.5 - center;
      const alpha = circle.data[(y * circle.width + x) * 4 + 3];
      if (deltaX * deltaX + deltaY * deltaY > radiusSquared && alpha !== 0) {
        throw new Error(`${geometry} overlay has no opaque pixels outside its round boundary.`);
      }
    }
  }
}
console.log("Passed: radial overlays keep their round perimeter.");

const horizontalComposite = createComposite({
  frames: [frame([255, 0, 0], [255, 0, 0], [255, 0, 0], [255, 0, 0]), frame([0, 255, 0], [0, 255, 0], [0, 255, 0], [0, 255, 0])],
  width: 2,
  height: 2,
  mode: "linear",
  movement: "vertical",
  slicePx: 1,
});
assertPixelsEqual(
  horizontalComposite.data,
  [255, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 255, 0, 255],
  "Horizontal barrier-grid composite alternates source frames by row.",
);

for (const geometry of radialGeometries) {
  const orderedFrames = [
    solidFrame([255, 0, 0], 17),
    solidFrame([0, 255, 0], 17),
    solidFrame([0, 0, 255], 17),
  ];
  const orderedComposite = createComposite({
    frames: orderedFrames,
    width: 17,
    height: 17,
    mode: "radial",
    radialCycles: 2,
    radialGeometry: geometry,
  });
  const orderedOverlay = createRadialOverlay({ side: 17, frameCount: 3, radialCycles: 2, radialGeometry: geometry });
  const orderSamples = [
    { x: 8, color: [255, 0, 0], alpha: 0 },
    { x: 11, color: [0, 255, 0], alpha: 255 },
    { x: 13, color: [0, 0, 255], alpha: 255 },
  ];
  for (const sample of orderSamples) {
    const compositePixel = Array.from(orderedComposite.data.subarray((8 * 17 + sample.x) * 4, (8 * 17 + sample.x) * 4 + 3));
    const overlayOffset = (orderedOverlay.width - 17) / 2;
    const overlayAlpha = orderedOverlay.data[((8 + overlayOffset) * orderedOverlay.width + sample.x + overlayOffset) * 4 + 3];
    assertPixelsEqual(compositePixel, sample.color, `${geometry} composite follows the selected three-frame order.`);
    if (overlayAlpha !== sample.alpha) {
      throw new Error(`${geometry} overlay openings and barriers match the selected three-frame order.`);
    }
  }

  const side = 8;
  const composite = createComposite({
    frames: [solidFrame([255, 0, 0], side), solidFrame([0, 255, 0], side)],
    width: side,
    height: side,
    mode: "radial",
    radialCycles: 2,
    radialGeometry: geometry,
  });
  const overlay = createRadialOverlay({ side, frameCount: 2, radialCycles: 2, radialGeometry: geometry });
  const compositePixel = (x, y) => Array.from(composite.data.subarray((y * side + x) * 4, (y * side + x) * 4 + 3));
  const overlayAlpha = (x, y) => overlay.data[(y * overlay.width + x) * 4 + 3];
  const frameZero = geometry === "spiral" ? [4, 3] : [6, 3];
  const frameOne = geometry === "spiral" ? [6, 3] : [4, 3];
  const overlayOffset = (overlay.width - side) / 2;

  assertPixelsEqual(compositePixel(...frameZero), [255, 0, 0], `${geometry} composite places the first selected frame on its transparent path.`);
  assertPixelsEqual(compositePixel(...frameOne), [0, 255, 0], `${geometry} composite places the next selected frame beneath an opaque barrier.`);
  if (overlayAlpha(frameZero[0] + overlayOffset, frameZero[1] + overlayOffset) !== 0
    || overlayAlpha(frameOne[0] + overlayOffset, frameOne[1] + overlayOffset) !== 255) {
    throw new Error(`${geometry} overlay alpha aligns its opening and barrier with the selected-frame composite order.`);
  }
  const barrierOffset = ((frameOne[1] + overlayOffset) * overlay.width + frameOne[0] + overlayOffset) * 4;
  assertPixelsEqual(overlay.data.subarray(barrierOffset, barrierOffset + 4), [0, 0, 0, 255], `${geometry} opaque barriers are black.`);
  if (overlayAlpha(0, 0) !== 0) {
    throw new Error(`${geometry} radial overlay leaves the corners beyond its required coverage disk transparent.`);
  }
}

const spiralSequence = [0, 1, 0, 1].map((radius) => radialFrameIndex(0, radius / 4, 2, 2, "spiral"));
if (spiralSequence.join(",") !== "0,1,0,1") {
  throw new Error("Spiral geometry changes frame continuously along its path around the center.");
}
const ringSequence = [0.1, 0.2, 0.3, 0.49, 0.51].map((radius) => radialFrameIndex(0, radius, 2, 2, "multiple-rings"));
if (ringSequence.join(",") !== "0,0,1,1,0") {
  throw new Error("Multiple-rings geometry keeps frames in distinct concentric bands.");
}

console.log("Passed: spiral and multiple-rings composite geometry and alpha masks.");

const tinyPng = Uint8Array.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082".match(/../g),
  (byte) => Number.parseInt(byte, 16),
);
const sizedPng = addPngResolution(tinyPng, getPixelsPerMeter(1000, 100));
const originalPngChunks = readPngChunks(tinyPng);
const pngChunks = readPngChunks(sizedPng);
const physicalScaleChunks = pngChunks.filter(({ type }) => type === "pHYs");
if (physicalScaleChunks.length !== 1 || pngChunks[1]?.type !== "pHYs") {
  throw new Error("PNG export includes physical resolution metadata immediately after its header.");
}
const density = new DataView(
  physicalScaleChunks[0].data.buffer,
  physicalScaleChunks[0].data.byteOffset,
  physicalScaleChunks[0].data.byteLength,
);
if (density.getUint32(0) !== 10_000 || density.getUint32(4) !== 10_000 || density.getUint8(8) !== 1) {
  throw new Error("PNG physical resolution preserves the selected print width in millimeters.");
}

const originalPngDimensions = getPngDimensions(originalPngChunks);
const sizedPngDimensions = getPngDimensions(pngChunks);
if (originalPngDimensions.width !== sizedPngDimensions.width
  || originalPngDimensions.height !== sizedPngDimensions.height) {
  throw new Error("Adding print-size metadata preserves the PNG's generated pixel dimensions.");
}
const originalImageChunks = originalPngChunks.filter(({ type }) => type !== "pHYs");
const sizedImageChunks = pngChunks.filter(({ type }) => type !== "pHYs");
if (originalImageChunks.length !== sizedImageChunks.length) {
  throw new Error("Adding print-size metadata preserves the original PNG chunks.");
}
originalImageChunks.forEach((chunk, index) => {
  assertBytesEqual(sizedImageChunks[index].bytes, chunk.bytes, `PNG ${chunk.type} chunk stays unchanged when adding print-size metadata.`);
});

console.log("Passed: PNG print metadata without changing pixels.");

const printPixelsPerMeter = getPixelsPerMeter(800, 100);
const compositePrintSize = getPrintDimensions(800, 600, printPixelsPerMeter);
const overlayPrintSize = getPrintDimensions(1200, 600, printPixelsPerMeter);
if (printPixelsPerMeter !== 8000
  || compositePrintSize.widthMm !== 100 || compositePrintSize.heightMm !== 75
  || overlayPrintSize.widthMm !== 150 || overlayPrintSize.heightMm !== 75) {
  throw new Error("Print dimensions use the same physical pixel scale for the composite and overlay.");
}

if (!fitsOnA4(210, 297) || !fitsOnA4(297, 210)
  || !fitsOnA4(280, 200) || !fitsOnA4(200, 280)
  || fitsOnA4(210.01, 297) || fitsOnA4(297.01, 210)) {
  throw new Error("A4 fit checks include exact portrait/landscape boundaries and reject overflow in both orientations.");
}

console.log("Passed: print-size calculations and A4 fit boundary.");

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

const defaultGifFrameIndices = getDefaultGifFrameIndices(12);
if (defaultGifFrameIndices.join(",") !== "0,4,8"
  || getDefaultGifFrameIndices(3).join(",") !== "0,1,2"
  || getDefaultGifFrameIndices(4).join(",") !== "0,1,3"
  || getDefaultGifFrameIndices(2).join(",") !== "0,1") {
  throw new Error("GIF imports default to three evenly spaced frames, or all frames when fewer than three exist.");
}
console.log("Passed: evenly spaced default GIF frame selection.");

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
