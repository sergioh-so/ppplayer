# Vendored CLATTER sources

These 17 files are copied **unchanged** from CLATTER (<https://github.com/clickysteve/clatter>,
commit `f9ddb05bd6d7f8a9c2a0a5b73a4ab8a50a59eae6`, 2026-10-31), Copyright (C) 2026 The CLATTER
contributors, GPL-3.0-only. They are kept here so that the corresponding source of the bundles
embedded in `ppplayer.html` is always in this repository, and so `tools/build-clatter.sh` can
rebuild them.

```
audio/lxr/lxr.ts          analysis/pitch.ts         analysis/voiceAnalysis.ts
rhythm/rng.ts             rhythm/euclid.ts          rhythm/styles.ts
rhythm/generate.ts        rhythm/mutate.ts          rhythm/seed.ts
sound/lxrParamIds.ts      sound/lxrParams.ts        sound/kitgen.ts
sound/voiceScore.ts       sound/kitcheck.ts         sound/kitWorker.ts
music/scale.ts            model/types.ts
```

Not CLATTER's, written for PPPlayer: `entry-logic.js`, `init-kit-entry.js`, and the generated
`init-kit.json` (the firmware's init kit, read from `lxr.wasm`).

To update: copy the same files from a newer CLATTER checkout over these, run
`sh tools/build-clatter.sh`, test, and update the commit above and in `NOTICE.md`.
