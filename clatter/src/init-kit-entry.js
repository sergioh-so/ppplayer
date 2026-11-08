/*
 * Build-time only: reads the firmware's init kit (every parameter's starting value) out of
 * the real engine, so the app does not have to start the engine just to know it.
 * Run by tools/build-clatter.sh:  node <bundled this> clatter/lxr.wasm > clatter/src/init-kit.json
 *
 * Copyright (C) 2026 Sergio Caruso (PPPlayer). SPDX-License-Identifier: GPL-3.0-only
 */
import fs from 'node:fs';
import { LxrEngine } from './audio/lxr/lxr.ts';
import { readKit } from './sound/kitcheck.ts';

const bytes = fs.readFileSync(process.argv[2]);
const engine = await LxrEngine.create(bytes, 1);
process.stdout.write(JSON.stringify(readKit(engine)));
