import {
  createComposite,
  createLinearOverlay,
  createRadialOverlay,
  getAspectRatioCanvasDimensions,
  getCoverLayout,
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
import { decodeGif } from "../site/js/gif.mjs";

function assertPixelsEqual(actual, expected, message) {
  const actualPixels = Array.from(actual);
  if (actualPixels.length !== expected.length || actualPixels.some((value, index) => value !== expected[index])) {
    throw new Error(`${message}\nExpected: ${expected}\nReceived: ${actualPixels}`);
  }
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
  throw new Error("Cover layout fills a thumbnail canvas and respects the selected focal point.");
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
  throw new Error("A wide first frame is fully visible at default zoom on its aspect-matched canvas.");
}

const tallFrameFit = getContainLayout({
  sourceWidth: 800,
  sourceHeight: 1600,
  targetWidth: tallCanvas.width,
  targetHeight: tallCanvas.height,
});
if (tallFrameFit.drawWidth !== tallCanvas.width || tallFrameFit.drawHeight !== tallCanvas.height
  || tallFrameFit.offsetX !== 0 || tallFrameFit.offsetY !== 0) {
  throw new Error("A tall first frame is fully visible at default zoom on its aspect-matched canvas.");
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

const adjustedTallFrame = getContainLayout({
  sourceWidth: 400,
  sourceHeight: 800,
  targetWidth: wideCanvas.width,
  targetHeight: wideCanvas.height,
  zoom: 2,
  focusX: 0,
  focusY: 1,
});
if (adjustedTallFrame.drawWidth !== 400 || adjustedTallFrame.drawHeight !== 800
  || adjustedTallFrame.offsetX !== 0 || adjustedTallFrame.offsetY !== -400) {
  throw new Error("Shared zoom and position remain available for mixed-aspect frames.");
}

console.log("Passed: aspect-matched defaults and mixed-aspect frame fitting.");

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
  movement: "vertical",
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
