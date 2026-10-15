const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 6_000, 8_000, 8_000];
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

export async function fetchWithTransientRetry(
    url,
    {
        fetchImpl = globalThis.fetch,
        wait = (delay) => new Promise((resolve) => setTimeout(resolve, delay)),
    } = {},
) {
    for (let attempt = 0; ; attempt++) {
        try {
            const response = await fetchImpl(url);
            if (!RETRYABLE_STATUSES.has(response.status) || attempt === RETRY_DELAYS_MS.length) {
                return response;
            }
        } catch (error) {
            if (!(error instanceof TypeError) || attempt === RETRY_DELAYS_MS.length) {
                throw error;
            }
        }

        await wait(RETRY_DELAYS_MS[attempt]);
    }
}
