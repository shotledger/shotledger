import { caliberKey, caliberSearchKeys } from './normalize';

// Match tiers, best first. Within a tier the caller's order (most-used first)
// is kept, so a shooter's own calibers still lead.
const EXACT = 0;
const NAME_PREFIX = 1;
const ALIAS_PREFIX = 2;
const NAME_SUBSTRING = 3;
const ALIAS_SUBSTRING = 4;

function tierOf(name: string, query: string): number | null {
  const { names, aliases } = caliberSearchKeys(name);
  if (names.includes(query) || aliases.includes(query)) return EXACT;
  if (names.some((key) => key.startsWith(query))) return NAME_PREFIX;
  if (aliases.some((key) => key.startsWith(query))) return ALIAS_PREFIX;
  if (names.some((key) => key.includes(query))) return NAME_SUBSTRING;
  if (aliases.some((key) => key.includes(query))) return ALIAS_SUBSTRING;
  return null;
}

/**
 * The caliber picker's filter (#973). The query is folded with `caliberKey`,
 * so `9x19`, `9X19` and `9 × 19` all find `9×19 mm`, and aliases count, so
 * `9mm luger` and `para` do too. Results rank an exact match first, then a
 * prefix of the name, a prefix of an alias, and last a match inside either.
 * A blank query returns `names` unchanged.
 */
export function searchCalibers(names: readonly string[], query: string): string[] {
  const key = caliberKey(query);
  if (!key) return [...names];
  const ranked: { name: string; tier: number; index: number }[] = [];
  names.forEach((name, index) => {
    const tier = tierOf(name, key);
    if (tier !== null) ranked.push({ name, tier, index });
  });
  ranked.sort((a, b) => a.tier - b.tier || a.index - b.index);
  return ranked.map((entry) => entry.name);
}
