// Client wrapper for authenticated MDRS bridge requests.

export interface MDRSRequestPayload {
    functionName: string;
    payload?: Record<string, any>;
    context?: Record<string, any>;
    sessionId?: string;
}

export interface MDRSResponsePayload {
    functionName: string;
    payload: any;
    context: any;
    sessionId: string | null;
    success: boolean;
    result?: any;
    durationMs: number;
    timestamp: string;
    error?: string;
    message?: string;
}

export class MDRSClient {
    private readonly bridgeUrl: string;
    private readonly accessToken: string;

    constructor(bridgeUrl: string = "http://127.0.0.1:9090", accessToken: string) {
        this.bridgeUrl = bridgeUrl.endsWith("/") ? bridgeUrl.slice(0, -1) : bridgeUrl;
        this.accessToken = accessToken;
    }

    private getHeaders(): HeadersInit {
        return {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.accessToken}`,
            "X-Client-Identifier": "MDRS-Orchestrator-Agent",
        };
    }

    public async executeMDRSFunction(
        request: MDRSRequestPayload,
    ): Promise<MDRSResponsePayload> {
        const endpoint = `${this.bridgeUrl}/mdrs`;

        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: this.getHeaders(),
                body: JSON.stringify({
                    functionName: request.functionName,
                    payload: request.payload ?? {},
                    context: request.context ?? {},
                    sessionId: request.sessionId,
                }),
            });

            if (!response.ok) {
                throw new Error(
                    `HTTP Error response from bridge: ${response.status} ${response.statusText}`,
                );
            }

            return (await response.json()) as MDRSResponsePayload;
        } catch (error: any) {
            return {
                functionName: request.functionName,
                payload: request.payload ?? {},
                context: request.context ?? {},
                sessionId: request.sessionId ?? null,
                success: false,
                durationMs: 0,
                timestamp: new Date().toISOString(),
                result: null,
                error: `MDRS Connection Failure: ${error?.message ?? String(error)}`,
                message: error?.message ? String(error.message) : String(error),
            };
        }
    }

    public async probeShardHealth(shardId: number): Promise<MDRSResponsePayload> {
        return this.executeMDRSFunction({
            functionName: "multimodal-dynamic-reality-synthesis",
            payload: {
                input: `Probe shard ${shardId}`,
                mode: "diagnostic",
                shardId,
            },
            context: {
                timestamp: Date.now(),
            },
        });
    }

    public async getSystemDiagnostics(): Promise<MDRSResponsePayload> {
        return this.executeMDRSFunction({
            functionName: "machine-driven-reality-synthesis",
            payload: { input: "status check", mode: "diagnostic" },
            context: {},
        });
    }
}
