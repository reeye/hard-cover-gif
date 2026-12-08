const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

export function getPixelsPerMeter(pixelWidth, printWidthMm) {
  if (!Number.isFinite(pixelWidth) || pixelWidth <= 0 || !Number.isFinite(printWidthMm) || printWidthMm <= 0) {
    throw new RangeError("Image width and intended print width must be positive numbers.");
  }
  return Math.round((pixelWidth * 1000) / printWidthMm);
}

export function addPngResolution(input, pixelsPerMeter) {
  if (!(input instanceof Uint8Array) || input.length < 33 || !hasPngSignature(input)) {
    throw new TypeError("Expected a PNG image.");
  }
  if (!Number.isInteger(pixelsPerMeter) || pixelsPerMeter < 1 || pixelsPerMeter > 0xffffffff) {
    throw new RangeError("PNG print resolution must be a positive whole number.");
  }

  const chunks = [];
  let offset = PNG_SIGNATURE.length;
  let foundHeader = false;
  while (offset < input.length) {
    if (offset + 12 > input.length) {
      throw new TypeError("PNG contains an incomplete chunk.");
    }
    const view = new DataView(input.buffer, input.byteOffset + offset, input.length - offset);
    const dataLength = view.getUint32(0);
    const chunkEnd = offset + 12 + dataLength;
    if (chunkEnd > input.length) {
      throw new TypeError("PNG contains an incomplete chunk.");
    }
    const type = String.fromCharCode(...input.subarray(offset + 4, offset + 8));

    if (type === "IHDR") {
      if (foundHeader) {
        throw new TypeError("PNG contains more than one image header.");
      }
      foundHeader = true;
      chunks.push(input.slice(offset, chunkEnd));
      chunks.push(createPhysicalScaleChunk(pixelsPerMeter));
    } else if (type !== "pHYs") {
      chunks.push(input.slice(offset, chunkEnd));
    }
    offset = chunkEnd;
  }

  if (!foundHeader) {
    throw new TypeError("PNG is missing its image header.");
  }

  const outputLength = PNG_SIGNATURE.length + chunks.reduce((total, chunk) => total + chunk.length, 0);
  const output = new Uint8Array(outputLength);
  output.set(PNG_SIGNATURE);
  let outputOffset = PNG_SIGNATURE.length;
  for (const chunk of chunks) {
    output.set(chunk, outputOffset);
    outputOffset += chunk.length;
  }
  return output;
}

function hasPngSignature(bytes) {
  return PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

function createPhysicalScaleChunk(pixelsPerMeter) {
  const typeAndData = new Uint8Array(13);
  typeAndData.set([112, 72, 89, 115], 0); // pHYs
  const data = new DataView(typeAndData.buffer);
  data.setUint32(4, pixelsPerMeter);
  data.setUint32(8, pixelsPerMeter);
  data.setUint8(12, 1);

  const chunk = new Uint8Array(21);
  const chunkView = new DataView(chunk.buffer);
  chunkView.setUint32(0, 9);
  chunk.set(typeAndData, 4);
  chunkView.setUint32(17, crc32(typeAndData));
  return chunk;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
