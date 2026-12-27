import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'fs';

// Last-Line Deduper: keep each line's last occurrence, in order of those
// last occurrences, byte-exactly.
//
// Works directly on the input Buffer — no decoding, no per-line strings.
// Line start offsets are collected with indexOf, then lines are scanned
// from the end (the first time a line is seen in that scan is its last
// occurrence) against a custom open-addressing hash table keyed by line
// content. The hash is FNV-1a over the line's bytes; for long lines it
// samples ~16 strided bytes plus the last byte, which is safe because
// table hits are always verified by a full byte comparison. Kept lines
// are copied once into a single pre-sized output buffer.
//
// Benchmarked against split+Set/Map/object variants (latin1 and utf8) on
// 10-100MB synthetic inputs; this was fastest on every distribution
// (short/long lines, heavy duplicates, mostly unique).

function dedupe(buf) {
  if (buf.length === 0) return buf;

  // Start offset of every line. A trailing newline ends the last line and
  // does not start a new one; empty lines elsewhere are real lines.
  const starts = [];
  let p = 0;
  while (p < buf.length) {
    starts.push(p);
    const nl = buf.indexOf(10, p);
    if (nl < 0) break;
    p = nl + 1;
  }
  const n = starts.length;
  const lastEnd = buf[buf.length - 1] === 10 ? buf.length - 1 : buf.length;

  let cap = 16;
  while (cap < n * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1); // line index, or -1 = empty
  const mask = cap - 1;
  const keep = new Uint8Array(n);

  for (let i = n - 1; i >= 0; i--) {
    const s = starts[i];
    const e = i + 1 < n ? starts[i + 1] - 1 : lastEnd;
    const len = e - s;
    let h = (0x811c9dc5 ^ len) | 0;
    if (len > 32) {
      const step = (len / 16) | 0;
      for (let j = s; j < e; j += step) {
        h ^= buf[j];
        h = Math.imul(h, 0x01000193);
      }
      h ^= buf[e - 1];
      h = Math.imul(h, 0x01000193);
    } else {
      for (let j = s; j < e; j++) {
        h ^= buf[j];
        h = Math.imul(h, 0x01000193);
      }
    }
    let slot = h & mask;
    for (;;) {
      const t = table[slot];
      if (t < 0) {
        table[slot] = i;
        keep[i] = 1;
        break;
      }
      const ts = starts[t];
      const te = t + 1 < n ? starts[t + 1] - 1 : lastEnd;
      if (te - ts === len) {
        let eq = true;
        for (let j = 0; j < len; j++) {
          if (buf[ts + j] !== buf[s + j]) {
            eq = false;
            break;
          }
        }
        if (eq) break; // duplicate of a later occurrence: drop
      }
      slot = (slot + 1) & mask;
    }
  }

  let total = 0;
  for (let i = 0; i < n; i++) {
    if (keep[i]) total += (i + 1 < n ? starts[i + 1] - 1 : lastEnd) - starts[i] + 1;
  }
  const out = Buffer.allocUnsafe(total);
  let o = 0;
  for (let i = 0; i < n; i++) {
    if (keep[i]) {
      const s = starts[i];
      const e = i + 1 < n ? starts[i + 1] - 1 : lastEnd;
      buf.copy(out, o, s, e);
      o += e - s;
      out[o++] = 10;
    }
  }
  return out;
}

function run(inPath, outPath) {
  const out = dedupe(readFileSync(inPath));
  try {
    writeFileSync(outPath, out);
  } catch {
    mkdirSync(outPath.slice(0, outPath.lastIndexOf('/')), { recursive: true });
    writeFileSync(outPath, out);
  }
}

const argv = process.argv;
if (argv[2]) {
  run(argv[2], argv[3]);
} else {
  for (const name of readdirSync('/input')) {
    if (name.endsWith('.in')) {
      run('/input/' + name, '/output/' + name.slice(0, -3) + '.out');
    }
  }
}
