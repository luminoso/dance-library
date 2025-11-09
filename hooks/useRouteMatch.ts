import { useMemo } from 'react';
import { useRouter } from './useRouter';

export const useRouteMatch = (pattern: string) => {
  const { path } = useRouter();

  return useMemo(() => {
    try {
      console.log(`[useRouteMatch] ENTER: path="${path}", pattern="${pattern}"`);
      
      const params: Record<string, string> = {};
      const patternSegments = pattern.split('/').filter(Boolean);
      const pathSegments = path.split('/').filter(Boolean);

      console.log(`[useRouteMatch] Segments:`, { patternSegments, pathSegments });

      const hasWildcard = pattern.endsWith('/*');
      const patternBaseLength = hasWildcard ? patternSegments.length - 1 : patternSegments.length;
      
      console.log(`[useRouteMatch] Config:`, { hasWildcard, patternBaseLength });

      if (pathSegments.length < patternBaseLength) {
        console.log(`[useRouteMatch] EXIT (fail): Path is shorter than pattern base.`);
        return null;
      }

      if (!hasWildcard && pathSegments.length !== patternSegments.length) {
        console.log(`[useRouteMatch] EXIT (fail): Path length does not match pattern length (no wildcard).`);
        return null;
      }
      
      console.log('[useRouteMatch] Starting segment loop...');
      for (let i = 0; i < patternBaseLength; i++) {
        const patternSeg = patternSegments[i];
        const pathSeg = pathSegments[i];
        console.log(`[useRouteMatch] Loop i=${i}: comparing "${patternSeg}" with "${pathSeg}"`);

        if (patternSeg.startsWith(':')) {
          const paramName = patternSeg.slice(1);
          params[paramName] = pathSeg;
          console.log(`[useRouteMatch]   -> Param match. params.${paramName} = "${pathSeg}"`);
        } else if (patternSeg !== pathSeg) {
          console.log(`[useRouteMatch]   -> Segment mismatch. EXITING (fail).`);
          return null;
        } else {
           console.log(`[useRouteMatch]   -> Exact match.`);
        }
      }
      console.log('[useRouteMatch] Segment loop finished.');

      if (hasWildcard) {
        params['*'] = pathSegments.slice(patternBaseLength).join('/');
        console.log(`[useRouteMatch] Wildcard match. params['*'] = "${params['*']}"`);
      }
      
      console.log(`[useRouteMatch] EXIT (success). Params:`, params);
      return { params };
    } catch (e) {
        console.error('[useRouteMatch] CRITICAL ERROR during match:', e);
        // Re-throw with a more informative message to aid debugging.
        throw new Error(`Error in useRouteMatch with path="${path}" and pattern="${pattern}": ${e}`);
    }
  }, [path, pattern]);
};
