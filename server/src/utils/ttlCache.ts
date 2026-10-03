/**
 * Keeps one loaded value for ttlMs, with concurrent gets sharing a single load.
 */
export function cached<T>(load: () => Promise<T>, ttlMs: number, now = Date.now) {
    let value: { data: T; expires: number } | null = null;
    let inflight: Promise<T> | null = null;
    // A load that started before clear() may have read pre-write data, so it must not be stored.
    let generation = 0;

    return {
        get(): Promise<T> {
            if (value && now() < value.expires) return Promise.resolve(value.data);
            if (inflight) return inflight;
            const started = generation;
            const promise = load().then(
                data => {
                    if (generation === started) {
                        value = { data, expires: now() + ttlMs };
                        inflight = null;
                    }
                    return data;
                },
                error => {
                    if (generation === started) inflight = null;
                    throw error;
                }
            );
            inflight = promise;
            return promise;
        },
        clear(): void {
            generation++;
            value = null;
            inflight = null;
        },
    };
}
