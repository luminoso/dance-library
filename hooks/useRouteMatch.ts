import { useMemo } from 'react';
import { useRouter } from './useRouter';

/** A pattern segment starting with ':' captures; a pattern ending in '/*' captures the rest under '*'. */
export const matchRoute = (pattern: string, path: string): { params: Record<string, string> } | null => {
  const params: Record<string, string> = {};
  const patternSegments = pattern.split('/').filter(Boolean);
  const pathSegments = path.split('/').filter(Boolean);

  const hasWildcard = pattern.endsWith('/*');
  const patternBaseLength = hasWildcard ? patternSegments.length - 1 : patternSegments.length;

  if (pathSegments.length < patternBaseLength) return null;
  if (!hasWildcard && pathSegments.length !== patternSegments.length) return null;

  for (let i = 0; i < patternBaseLength; i++) {
    const patternSeg = patternSegments[i];
    const pathSeg = pathSegments[i];

    if (patternSeg.startsWith(':')) {
      params[patternSeg.slice(1)] = pathSeg;
    } else if (patternSeg !== pathSeg) {
      return null;
    }
  }

  if (hasWildcard) {
    params['*'] = pathSegments.slice(patternBaseLength).join('/');
  }

  return { params };
};

export const useRouteMatch = (pattern: string) => {
  const { path } = useRouter();

  return useMemo(() => matchRoute(pattern, path), [path, pattern]);
};
