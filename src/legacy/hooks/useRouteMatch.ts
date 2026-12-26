import { useMemo } from 'react';
import { useRouter } from './useRouter';
import { matchRoute } from './matchRoute';

export const useRouteMatch = (pattern: string) => {
  const { path } = useRouter();

  return useMemo(() => matchRoute(pattern, path), [path, pattern]);
};
