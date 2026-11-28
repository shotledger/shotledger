import { defineConfig, mergeConfig } from 'vitest/config';

import base from './vitest.config';

// Stryker's vitest config: the shared one, with every test file in a fresh
// module graph (#948). `pnpm check` keeps `isolate: false` for speed, but under
// it Stryker's perTest coverage loses the hits of test files that run after
// a worker has already loaded the modules they test, so it scores those
// mutants NoCoverage: 54 % on main with a warm transform cache, 3 % with a
// cold one. Isolated, the same run scores 97 % and takes about 24 minutes
// instead of 4; the gauntlet runs weekly, not on every PR.
export default mergeConfig(base, defineConfig({ test: { isolate: true } }));
