/** A pattern segment starting with ':' captures. */
export const matchRoute = (pattern: string, path: string): { params: Record<string, string> } | null => {
  const params: Record<string, string> = {};
  const patternSegments = pattern.split('/').filter(Boolean);
  const pathSegments = path.split('/').filter(Boolean);

  if (pathSegments.length !== patternSegments.length) return null;

  for (const [i, patternSeg] of patternSegments.entries()) {
    if (patternSeg.startsWith(':')) {
      params[patternSeg.slice(1)] = pathSegments[i]!;
    } else if (patternSeg !== pathSegments[i]) {
      return null;
    }
  }

  return { params };
};
