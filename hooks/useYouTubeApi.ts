import { useEffect, useState } from 'react';

const IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';

const isApiLoaded = () => Boolean((window as any).YT?.Player);

// The IFrame API calls a single global hook, so every caller chains onto whatever is already there.
export const useYouTubeApi = (): boolean => {
  const [isReady, setIsReady] = useState(isApiLoaded);

  useEffect(() => {
    if (isReady) return;

    const chained = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => {
      chained?.();
      setIsReady(true);
    };

    if (!document.querySelector(`script[src="${IFRAME_API_SRC}"]`)) {
      const tag = document.createElement('script');
      tag.src = IFRAME_API_SRC;
      document.head.appendChild(tag);
    }
  }, [isReady]);

  return isReady;
};
