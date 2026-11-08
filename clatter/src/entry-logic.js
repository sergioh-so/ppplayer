/*
 * What PPPlayer takes from CLATTER: the kit and rhythm generators and their data.
 * Bundled by tools/build-clatter.sh into clatter/clatter-logic.js (global `ClatterLogic`).
 *
 * Copyright (C) 2026 Sergio Caruso (PPPlayer). SPDX-License-Identifier: GPL-3.0-only
 * Everything imported here is CLATTER's own code, unchanged (Copyright (C) 2026 The CLATTER
 * contributors, GPL-3.0-only); see clatter/src/VENDORED.md and NOTICE.md.
 */
import INIT_KIT from './init-kit.json';

export { INIT_KIT };
export { generateKit, mutateKit, KIT_WILDNESS_DEFAULT, voiceKeys } from './sound/kitgen.ts';
export { VOICE_PARAMS, HARDWARE_ONLY, formatValue, GROUPS, VOICES } from './sound/lxrParams.ts';
export { generate } from './rhythm/generate.ts';
export { mutate } from './rhythm/mutate.ts';
export { STYLES, styleById } from './rhythm/styles.ts';
export { Rng, hash32 } from './rhythm/rng.ts';
export { randomSeedValue, parseSeedInput, seedLabel } from './rhythm/seed.ts';
