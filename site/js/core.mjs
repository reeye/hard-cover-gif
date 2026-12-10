export function createComposite({ frames, width, height, mode = "linear", orientation = "vertical", slicePx = 1, radialCycles = 48 }) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError("Canvas dimensions must be positive whole pixels.");
  }
  if (mode !== "linear" && mode !== "radial") {
    throw new RangeError("Unsupported composite pattern.");
  }
  if (mode === "linear" && orientation !== "vertical" && orientation !== "horizontal") {
    throw new RangeError("Choose vertical or horizontal barriers.");
  }
  if (mode === "linear" && (!Number.isInteger(slicePx) || slicePx < 1)) {
    throw new RangeError("Slice width must be a positive whole number of pixels.");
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
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const coordinate = orientation === "vertical" ? x : y;
      const frameIndex = mode === "radial"
        ? radialFrameIndex(Math.atan2(y + 0.5 - height / 2, x + 0.5 - width / 2), frameCount, radialCycles)
        : linearFrameIndex(coordinate, slicePx, frameCount);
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

export function getLinearSliceSize({ sliceWidth, sliceUnit, canvasWidth, printWidthMm }) {
  if (!Number.isFinite(sliceWidth) || sliceWidth <= 0) {
    throw new RangeError("Slice width must be a positive number.");
  }
  if (sliceUnit !== "mm" && sliceUnit !== "px") {
    throw new RangeError("Choose millimeters or pixels for the slice width.");
  }
  if (!Number.isInteger(canvasWidth) || canvasWidth < 1) {
    throw new RangeError("Canvas width must be a positive whole number of pixels.");
  }
  if (!Number.isFinite(printWidthMm) || printWidthMm <= 0) {
    throw new RangeError("Print width must be a positive number of millimeters.");
  }

  const requestedPixels = sliceUnit === "mm"
    ? sliceWidth * canvasWidth / printWidthMm
    : sliceWidth;
  const slicePx = Math.round(requestedPixels);
  if (!Number.isFinite(requestedPixels) || slicePx < 1) {
    throw new RangeError("Slice width rounds to less than one output pixel. Increase it or choose a larger canvas.");
  }

  return {
    slicePx,
    sliceMm: slicePx * printWidthMm / canvasWidth,
  };
}

export function getLinearOverlayGeometry({ width, height, orientation = "vertical" }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError("Canvas dimensions must be positive whole pixels.");
  }
  if (orientation !== "vertical" && orientation !== "horizontal") {
    throw new RangeError("Choose vertical or horizontal barriers.");
  }

  const travelDimension = orientation === "vertical" ? width : height;
  const overlayDimension = Math.round(travelDimension * 1.5);
  // Keep the mask on the pixel grid; any odd extra pixel goes on the far end.
  const alignmentOffset = Math.floor((overlayDimension - travelDimension) / 2);
  return {
    width: orientation === "vertical" ? overlayDimension : width,
    height: orientation === "horizontal" ? overlayDimension : height,
    alignmentOffset,
  };
}

export function getLinearMovementRange({ alignmentOffset, frameCount, slicePx }) {
  if (!Number.isInteger(alignmentOffset) || alignmentOffset < 0) {
    throw new RangeError("Overlay margin must be a non-negative whole number of pixels.");
  }
  if (!Number.isInteger(frameCount) || frameCount < 2 || frameCount > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isInteger(slicePx) || slicePx < 1) {
    throw new RangeError("Slice width must be a positive whole number of pixels.");
  }

  const travelPx = frameCount * slicePx;
  if (travelPx > alignmentOffset) {
    throw new RangeError(
      `A full ${travelPx}-pixel frame cycle exceeds the ${alignmentOffset}-pixel centered overlay margin. Reduce the slice width, choose fewer frames, or increase the canvas size.`,
    );
  }

  return {
    travelPx,
    translationStart: -alignmentOffset,
    translationEnd: -alignmentOffset + travelPx,
  };
}

export function createLinearOverlay({ width, height, frameCount, slicePx, orientation = "vertical" }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError("Canvas dimensions must be positive whole pixels.");
  }
  if (!Number.isInteger(frameCount) || frameCount < 2 || frameCount > 4) {
    throw new RangeError("Choose between two and four source frames.");
  }
  if (!Number.isInteger(slicePx) || slicePx < 1) {
    throw new RangeError("Slice width must be a positive whole number of pixels.");
  }
  if (orientation !== "vertical" && orientation !== "horizontal") {
    throw new RangeError("Choose vertical or horizontal barriers.");
  }

  const geometry = getLinearOverlayGeometry({ width, height, orientation });
  const { width: overlayWidth, height: overlayHeight, alignmentOffset } = geometry;
  const { travelPx } = getLinearMovementRange({ alignmentOffset, frameCount, slicePx });
  const data = new Uint8ClampedArray(overlayWidth * overlayHeight * 4);

  for (let y = 0; y < overlayHeight; y += 1) {
    for (let x = 0; x < overlayWidth; x += 1) {
      const coordinate = orientation === "vertical" ? x : y;
      const frameIndex = linearFrameIndex(coordinate - alignmentOffset, slicePx, frameCount);
      const pixelOffset = (y * overlayWidth + x) * 4;
      if (frameIndex !== 0) {
        data[pixelOffset + 3] = 255;
      }
    }
  }

  return {
    width: overlayWidth,
    height: overlayHeight,
    travelPx,
    alignmentOffset,
    data,
  };
}

function linearFrameIndex(coordinate, slicePx, frameCount) {
  const scaledSlice = coordinate / slicePx;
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
