const LINEAR_BARRIER_PATTERNS = ["straight", "sinus", "chessboard", "zigzag"];

export function createComposite({
  frames,
  width,
  height,
  mode = "linear",
  movement = "horizontal",
  barrierPattern = "straight",
  slicePx = 1,
  radialCycles = 48,
}) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError("Canvas dimensions must be positive whole pixels.");
  }
  if (mode !== "linear" && mode !== "radial") {
    throw new RangeError("Unsupported composite pattern.");
  }
  if (mode === "linear" && movement !== "horizontal" && movement !== "vertical") {
    throw new RangeError("Choose horizontal or vertical movement.");
  }
  if (mode === "linear" && !LINEAR_BARRIER_PATTERNS.includes(barrierPattern)) {
    throw new RangeError("Choose a supported linear barrier pattern.");
  }
  if (mode === "linear" && (!Number.isFinite(slicePx) || slicePx <= 0)) {
    throw new RangeError("Slice width must be a positive number of pixels.");
  }
  if (mode === "radial" && width !== height) {
    throw new RangeError("Circular patterns require a square output canvas.");
  }
  if (mode === "radial" && (!Number.isInteger(radialCycles) || radialCycles < 1)) {
    throw new RangeError("Radial cycle count must be a positive whole number.");
  }

  const expectedLength = width * height * 4;
  if (frames.some((frame) => !frame?.data || frame.data.length !== expectedLength)) {
    throw new RangeError("All source frames must match the output canvas dimensions.");
  }

  const data = new Uint8ClampedArray(expectedLength);
  const frameCount = frames.length;
  const acrossLength = movement === "horizontal" ? height : width;
  const barrierDisplacements = mode === "linear"
    ? getLinearPatternDisplacements({ acrossLength, slicePx, frameCount, barrierPattern })
    : null;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alongCoordinate = movement === "horizontal" ? x : y;
      const acrossCoordinate = movement === "horizontal" ? y : x;
      const frameIndex = mode === "radial"
        ? radialFrameIndex(Math.atan2(y + 0.5 - height / 2, x + 0.5 - width / 2), frameCount, radialCycles)
        : linearFrameIndex(alongCoordinate, barrierDisplacements[acrossCoordinate], slicePx, frameCount);
      const pixelOffset = (y * width + x) * 4;
      const source = frames[frameIndex].data;
      data[pixelOffset] = source[pixelOffset];
      data[pixelOffset + 1] = source[pixelOffset + 1];
      data[pixelOffset + 2] = source[pixelOffset + 2];
      data[pixelOffset + 3] = source[pixelOffset + 3];
    }
  }

  return { width, height, data };
}

export function getLinearGeometry({ width, height, frameCount, slicePx, movement = "horizontal" }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError("Canvas dimensions must be positive whole pixels.");
  }
  if (!Number.isInteger(frameCount) || frameCount < 2 || frameCount > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isFinite(slicePx) || slicePx <= 0) {
    throw new RangeError("Slice width must be a positive number of pixels.");
  }
  if (movement !== "horizontal" && movement !== "vertical") {
    throw new RangeError("Choose horizontal or vertical movement.");
  }

  const travelPx = frameCount * slicePx;
  const alignmentOffset = Math.ceil(travelPx);
  const overlayWidth = movement === "horizontal" ? width + 2 * alignmentOffset : width;
  const overlayHeight = movement === "vertical" ? height + 2 * alignmentOffset : height;
  return { overlayWidth, overlayHeight, travelPx, alignmentOffset };
}

export function createLinearOverlay({ width, height, frameCount, slicePx, movement = "horizontal", barrierPattern = "straight" }) {
  if (!LINEAR_BARRIER_PATTERNS.includes(barrierPattern)) {
    throw new RangeError("Choose a supported linear barrier pattern.");
  }

  const geometry = getLinearGeometry({ width, height, frameCount, slicePx, movement });
  const { overlayWidth, overlayHeight, travelPx, alignmentOffset } = geometry;
  const data = new Uint8ClampedArray(overlayWidth * overlayHeight * 4);
  const acrossLength = movement === "horizontal" ? height : width;
  const barrierDisplacements = getLinearPatternDisplacements({ acrossLength, slicePx, frameCount, barrierPattern });

  for (let y = 0; y < overlayHeight; y += 1) {
    for (let x = 0; x < overlayWidth; x += 1) {
      const alongCoordinate = movement === "horizontal" ? x : y;
      const acrossCoordinate = movement === "horizontal" ? y : x;
      const frameIndex = linearFrameIndex(
        alongCoordinate - alignmentOffset,
        barrierDisplacements[acrossCoordinate],
        slicePx,
        frameCount,
      );
      const pixelOffset = (y * overlayWidth + x) * 4;
      if (frameIndex !== 0) {
        data[pixelOffset + 3] = 255;
      }
    }
  }

  return {
    ...geometry,
    width: overlayWidth,
    height: overlayHeight,
    data,
  };
}

function getLinearPatternDisplacements({ acrossLength, slicePx, frameCount, barrierPattern }) {
  const cyclePx = frameCount * slicePx;
  // Sinus and zigzag offsets span one wave across the perpendicular axis and shift by half a frame cycle.
  return Array.from({ length: acrossLength }, (_, acrossCoordinate) => {
    const acrossPosition = acrossCoordinate + 0.5;
    if (barrierPattern === "sinus") {
      return (cyclePx / 2) * Math.sin((2 * Math.PI * acrossPosition) / acrossLength);
    }
    if (barrierPattern === "chessboard") {
      // Shift one slice per perpendicular cell so the composite forms square, staggered frame cells.
      return Math.floor(acrossPosition / slicePx) * slicePx;
    }
    if (barrierPattern === "zigzag") {
      const cyclePosition = (acrossPosition / acrossLength) % 1;
      const triangle = 1 - 4 * Math.abs(cyclePosition - 0.5);
      return (cyclePx / 2) * triangle;
    }
    return 0;
  });
}

function linearFrameIndex(alongCoordinate, barrierDisplacement, slicePx, frameCount) {
  const scaledSlice = (alongCoordinate - barrierDisplacement) / slicePx;
  const sliceIndex = Math.floor(scaledSlice + Number.EPSILON * Math.max(1, Math.abs(scaledSlice)));
  return ((sliceIndex % frameCount) + frameCount) % frameCount;
}

export function getCoverLayout({ sourceWidth, sourceHeight, targetWidth, targetHeight, zoom = 1, focusX = 0.5, focusY = 0.5 }) {
  if ([sourceWidth, sourceHeight, targetWidth, targetHeight].some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError("Source and output dimensions must be positive numbers.");
  }
  if (!Number.isFinite(zoom) || zoom < 1) {
    throw new RangeError("Crop zoom must be at least one.");
  }

  const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight) * zoom;
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const horizontalOverflow = Math.max(0, drawWidth - targetWidth);
  const verticalOverflow = Math.max(0, drawHeight - targetHeight);
  const horizontalFocus = Math.min(1, Math.max(0, focusX));
  const verticalFocus = Math.min(1, Math.max(0, focusY));

  return {
    drawWidth,
    drawHeight,
    offsetX: -horizontalOverflow * horizontalFocus,
    offsetY: -verticalOverflow * verticalFocus,
  };
}

export function getAspectRatioCanvasDimensions({
  sourceWidth,
  sourceHeight,
  preferredSide = 800,
  minSide = 256,
  maxSide = 1600,
}) {
  if ([sourceWidth, sourceHeight, preferredSide, minSide, maxSide]
    .some((value) => !Number.isFinite(value) || value <= 0)
    || !Number.isInteger(preferredSide)
    || !Number.isInteger(minSide)
    || !Number.isInteger(maxSide)
    || minSide > maxSide) {
    throw new RangeError("Source and canvas dimensions must be positive whole pixels.");
  }

  const minimumAspect = minSide / maxSide;
  const maximumAspect = maxSide / minSide;
  const sourceAspect = sourceWidth / sourceHeight;
  const aspect = Math.min(maximumAspect, Math.max(minimumAspect, sourceAspect));
  const minimumLongSide = minSide * Math.max(aspect, 1 / aspect);
  const longSide = Math.min(maxSide, Math.max(preferredSide, minimumLongSide));

  if (aspect >= 1) {
    const width = Math.round(longSide);
    return { width, height: Math.max(minSide, Math.round(width / aspect)) };
  }

  const height = Math.round(longSide);
  return { width: Math.max(minSide, Math.round(height * aspect)), height };
}

export function getContainLayout({ sourceWidth, sourceHeight, targetWidth, targetHeight, zoom = 1, focusX = 0.5, focusY = 0.5 }) {
  if ([sourceWidth, sourceHeight, targetWidth, targetHeight].some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError("Source and output dimensions must be positive numbers.");
  }
  if (!Number.isFinite(zoom) || zoom < 1) {
    throw new RangeError("Crop zoom must be at least one.");
  }

  const scale = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight) * zoom;
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const horizontalFocus = Math.min(1, Math.max(0, focusX));
  const verticalFocus = Math.min(1, Math.max(0, focusY));

  return {
    drawWidth,
    drawHeight,
    offsetX: (targetWidth - drawWidth) * horizontalFocus,
    offsetY: (targetHeight - drawHeight) * verticalFocus,
  };
}

export function radialFrameIndex(angleRadians, frameCount, radialCycles = 48) {
  if (!Number.isFinite(angleRadians)) {
    throw new RangeError("Radial angle must be a finite number.");
  }
  if (!Number.isInteger(frameCount) || frameCount < 2 || frameCount > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isInteger(radialCycles) || radialCycles < 1) {
    throw new RangeError("Radial cycle count must be a positive whole number.");
  }

  const fullTurn = Math.PI * 2;
  const remainder = angleRadians % fullTurn;
  const angle = remainder < 0 ? remainder + fullTurn : remainder;
  const totalSectors = frameCount * radialCycles;
  const scaledSector = (angle / fullTurn) * totalSectors;
  const sectorIndex = Math.floor(scaledSector + Number.EPSILON * Math.max(1, scaledSector)) % totalSectors;
  return sectorIndex % frameCount;
}

export function getRadialGeometry({ side, frameCount, radialCycles = 48 }) {
  if (!Number.isInteger(side) || side < 1) {
    throw new RangeError("Circular output must have a positive whole-pixel side length.");
  }
  if (!Number.isInteger(frameCount) || frameCount < 2 || frameCount > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isInteger(radialCycles) || radialCycles < 1) {
    throw new RangeError("Radial cycle count must be a positive whole number.");
  }

  const overlaySide = Math.ceil(side * Math.SQRT2);
  return {
    overlaySide,
    alignmentOffset: (overlaySide - side) / 2,
    radius: side / Math.SQRT2,
    totalSectors: frameCount * radialCycles,
    sectorAngleRadians: (Math.PI * 2) / (frameCount * radialCycles),
  };
}

export function createRadialOverlay({ side, frameCount, radialCycles = 48 }) {
  const geometry = getRadialGeometry({ side, frameCount, radialCycles });
  const { overlaySide, radius } = geometry;
  const data = new Uint8ClampedArray(overlaySide * overlaySide * 4);
  const center = overlaySide / 2;
  const radiusSquared = radius * radius;

  for (let y = 0; y < overlaySide; y += 1) {
    for (let x = 0; x < overlaySide; x += 1) {
      const deltaX = x + 0.5 - center;
      const deltaY = y + 0.5 - center;
      if (deltaX * deltaX + deltaY * deltaY > radiusSquared) {
        continue;
      }

      const frameIndex = radialFrameIndex(Math.atan2(deltaY, deltaX), frameCount, radialCycles);
      if (frameIndex !== 0) {
        data[(y * overlaySide + x) * 4 + 3] = 255;
      }
    }
  }

  return { ...geometry, width: overlaySide, height: overlaySide, data };
}
