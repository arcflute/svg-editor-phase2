import { createHash } from 'node:crypto';

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value === null || value === undefined) return Buffer.alloc(0);
  if (typeof value === 'string') return Buffer.from(value, 'utf8');
  if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  throw new TypeError('expected Buffer, ArrayBufferView, or string');
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function formatByte(buffer, index) {
  if (index >= buffer.length) return 'EOF';
  return `0x${buffer[index].toString(16).padStart(2, '0')}`;
}

function formatSnippet(buffer, offset) {
  const start = Math.max(0, offset - 24);
  const end = Math.min(buffer.length, offset + 24);
  return JSON.stringify(buffer.subarray(start, end).toString('utf8'));
}

function locateFirstDifference(left, right) {
  const minLength = Math.min(left.length, right.length);
  let offset = minLength;
  for (let i = 0; i < minLength; i++) {
    if (left[i] !== right[i]) {
      offset = i;
      break;
    }
  }

  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < offset; i++) {
    if (left[i] === 0x0a) {
      line++;
      lastNewline = i;
    }
  }

  return Object.freeze({
    offset,
    line,
    column: offset - lastNewline,
    leftByte: formatByte(left, offset),
    rightByte: formatByte(right, offset),
    leftSnippet: formatSnippet(left, offset),
    rightSnippet: formatSnippet(right, offset),
  });
}

/** Strict byte-by-byte stream comparator reporting SHA-256 digests and first mismatch location. */
export class ByteDiff {
  static compare(leftInput, rightInput, streamName) {
    const left = toBuffer(leftInput);
    const right = toBuffer(rightInput);
    const equal = Buffer.compare(left, right) === 0;
    const mismatch = equal ? null : locateFirstDifference(left, right);

    return Object.freeze({
      stream: streamName,
      equal,
      leftLength: left.length,
      rightLength: right.length,
      leftSha256: sha256(left),
      rightSha256: sha256(right),
      mismatch,
    });
  }
}
