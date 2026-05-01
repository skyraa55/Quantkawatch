import { readFileSync } from 'fs';

const inputPath = process.argv[2];
if (!inputPath) {
  console.error('Usage: node scripts/qse-validation/validate.js <bytes.bin>');
  process.exit(1);
}

const bytes = new Uint8Array(readFileSync(inputPath));

const monobit = () => {
  let ones = 0;
  for (const b of bytes) {
    ones += b.toString(2).split('1').length - 1;
  }
  const total = bytes.length * 8;
  const zeros = total - ones;
  return {
    ones,
    zeros,
    bias: Math.abs(ones - zeros) / total
  };
};

const runs = () => {
  let runCount = 0;
  let prev = -1;
  for (const b of bytes) {
    for (let i = 0; i < 8; i += 1) {
      const bit = (b >> i) & 1;
      if (bit !== prev) {
        runCount += 1;
      }
      prev = bit;
    }
  }
  return { runCount };
};

const report = {
  sizeBytes: bytes.length,
  monobit: monobit(),
  runs: runs(),
  nistBoundary: {
    status: 'not-run',
    note: 'Use captured bytes with NIST SP 800-22 suite externally. This harness prepares byte capture and coarse pre-checks only.'
  }
};

console.log(JSON.stringify(report, null, 2));
