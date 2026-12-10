import {
  createComposite,
  createLinearOverlay,
  createRadialOverlay,
  getCoverLayout,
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
  "Vertical barrier-grid composite alternates one-pixel slices from frames in order.",
);

console.log("Passed: linear composite slice order.");

const overlay = createLinearOverlay({
  width: 3,
  height: 1,
  frameCount: 3,
  slicePx: 1,
  movement: "horizontal",
});

assertPixelsEqual(
  overlay.data.filter((_, index) => index % 4 === 3),
  [0, 255, 255, 0, 255, 255, 0, 255, 255],
  "Linear overlay has one transparent slice for every three-slice frame cycle.",
);
if (overlay.width !== 9 || overlay.height !== 1 || overlay.travelPx !== 3 || overlay.alignmentOffset !== 3) {
  throw new Error("Linear overlay includes one full frame cycle on either side of the composite.");
}

console.log("Passed: linear overlay openings and movement allowance.");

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
const patternFrames = patternFrameColors.map((color) => solidImageFrame(4, 4, color));
const expectedLinearPatterns = {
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

for (const [barrierPattern, expectedByMovement] of Object.entries(expectedLinearPatterns)) {
  for (const [movement, expectedRows] of Object.entries(expectedByMovement)) {
    const expectedGrid = expectedRows.map((row) => Array.from(row, Number));
    const expectedComposite = expectedGrid.flatMap((row) => row.flatMap((frameIndex) => [
      ...patternFrameColors[frameIndex],
      255,
    ]));
    const composite = createComposite({
      frames: patternFrames,
      width: 4,
      height: 4,
      mode: "linear",
      movement,
      barrierPattern,
      slicePx: 1,
    });
    assertPixelsEqual(
      composite.data,
      expectedComposite,
      `${barrierPattern} composite follows ${movement} movement and selected-frame order.`,
    );

    const overlay = createLinearOverlay({
      width: 4,
      height: 4,
      frameCount: patternFrames.length,
      slicePx: 1,
      movement,
      barrierPattern,
    });
    const alignmentOffset = 2;
    const expectedOverlayWidth = movement === "horizontal" ? 8 : 4;
    const expectedOverlayHeight = movement === "vertical" ? 8 : 4;
    if (overlay.width !== expectedOverlayWidth || overlay.height !== expectedOverlayHeight
      || overlay.travelPx !== 2 || overlay.alignmentOffset !== alignmentOffset) {
      throw new Error(`${barrierPattern} overlay extends along ${movement} movement and stays centered.`);
    }

    const expectedAlpha = [];
    for (let y = 0; y < overlay.height; y += 1) {
      for (let x = 0; x < overlay.width; x += 1) {
        const alongCoordinate = movement === "horizontal" ? x : y;
        const framePosition = modulo(alongCoordinate - alignmentOffset, patternFrames.length);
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
      `${barrierPattern} overlay alpha matches its ${movement} composite geometry.`,
    );
    for (let offset = 0; offset < overlay.data.length; offset += 4) {
      if (overlay.data[offset] !== 0 || overlay.data[offset + 1] !== 0 || overlay.data[offset + 2] !== 0) {
        throw new Error(`${barrierPattern} overlay barriers are black for ${movement} movement.`);
      }
    }
  }
}

console.log("Passed: straight, sinus, chessboard, and zigzag geometry in both movement directions.");

const selectedOrderColors = [[0, 0, 255], [255, 0, 0], [0, 255, 0]];
const selectedOrderFrames = selectedOrderColors.map((color) => solidImageFrame(6, 1, color));
const selectedOrderComposite = createComposite({
  frames: selectedOrderFrames,
  width: 6,
  height: 1,
  mode: "linear",
  movement: "horizontal",
  slicePx: 1,
});
assertPixelsEqual(
  selectedOrderComposite.data,
  Array.from({ length: 6 }, (_, index) => [...selectedOrderColors[index % selectedOrderColors.length], 255]).flat(),
  "Linear composites cycle through frames in the supplied selected-frame order.",
);

const fractionalOverlay = createLinearOverlay({
  width: 4,
  height: 1,
  frameCount: 2,
  slicePx: 1.25,
  movement: "horizontal",
});
if (fractionalOverlay.width !== 10 || fractionalOverlay.alignmentOffset !== 3 || fractionalOverlay.travelPx !== 2.5) {
  throw new Error("Fractional slice widths keep the composite centered within an integer-pixel overlay.");
}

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
