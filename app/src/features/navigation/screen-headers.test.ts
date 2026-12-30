import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const routes = join(__dirname, '../../app');
// Comments are dropped, so a commented-out registration does not count.
const layout = readFileSync(join(routes, '_layout.tsx'), 'utf8').replace(
  /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm,
  '',
);

/** Screens that draw their own way back, so need no header bar. */
const OWN_WAY_BACK = ['session/[id]/photo'];

function routeNames(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    // The tabs have their tab bar, and dev has its own layout.
    if (entry.isDirectory()) return ['(tabs)', 'dev'].includes(entry.name) ? [] : routeNames(path);
    if (!entry.name.endsWith('.tsx') || entry.name === '_layout.tsx') return [];
    return [relative(routes, path).replace(/\.tsx$/, '')];
  });
}

/** The `<Stack.Screen name="…" … />` element for a route, or nothing. */
function declaration(name: string): string | undefined {
  return layout
    .split('<Stack.Screen')
    .find((part) => part.trimStart().startsWith(`name="${name}"`));
}

describe('pushed screens', () => {
  const pushed = routeNames(routes).filter((name) => !OWN_WAY_BACK.includes(name));

  it('finds the routes', () => {
    expect(pushed).toContain('settings/personal');
  });

  it.each(pushed)('%s has a header with a back arrow (#1016)', (name) => {
    expect(declaration(name)).toContain('headerShown: true');
  });
});
