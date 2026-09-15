import { useMemo } from 'react';
import { useRouter } from './useRouter';

/** A pattern segment starting with ':' captures. */
export const matchRoute = (pattern: string, path: string): { params: Record<string, string> } | null => {
  const params: Record<string, string> = {};
  const patternSegments = pattern.split('/').filter(Boolean);
  const pathSegments = path.split('/').filter(Boolean);

  if (pathSegments.length !== patternSegments.length) return null;

  for (let i = 0; i < patternSegments.length; i++) {
    const patternSeg = patternSegments[i];

    if (patternSeg.startsWith(':')) {
      params[patternSeg.slice(1)] = pathSegments[i];
    } else if (patternSeg !== pathSegments[i]) {
      return null;
    }
  }

  return { params };
};

export const useRouteMatch = (pattern: string) => {
  const { path } = useRouter();

  return useMemo(() => matchRoute(pattern, path), [path, pattern]);
};
