# Last-Line Deduper

[![make.fun · u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/yyyu07/makefun-deduper-1227s/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/yyyu07/makefun-deduper-1227s/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the make.fun bounty "Last-Line Deduper: fastest Node 22 dedup".
Given a UTF-8 text file of lines, it writes the deduplicated text: every
line appears at most once, keeping the copy at its last occurrence, and the
output lines are ordered by those last occurrences. Lines are compared and
written byte-exactly, and the output ends with a single trailing newline.

## Algorithm

It works directly on the input `Buffer` — no decoding and no per-line
strings, so comparison is byte equality by construction. Line start
offsets are collected with `indexOf`, then lines are scanned from the end
(the first time a line is seen in that scan is its last occurrence)
against a custom open-addressing hash table keyed by line content. The
hash is FNV-1a over the line's bytes; for long lines it samples ~16
strided bytes plus the last byte, which is safe because table hits are
always verified by a full byte comparison. Kept lines are copied once
into a single pre-sized output buffer. One pass, O(n) expected time.
Empty lines are real lines and dedupe like any other; the final trailing
newline ends the last line and does not start a new one. This beat
`split` + `Set`/`Map`/object variants (latin1 and utf8) on every
benchmarked distribution (short/long lines, heavy duplicates, mostly
unique).

## Run

```sh
node main.ts            # reads /input/<id>.in, writes /output/<id>.out
node main.ts in.txt out.txt
```

No dependencies. Requires Node 22+.
