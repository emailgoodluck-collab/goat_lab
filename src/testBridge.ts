import { MDRSClient } from "./mdrsClient.js";

const BRIDGE_URL = "http://127.0.0.1:9090";
const ACCESS_TOKEN = "uJ-I2B5c1FEgnrQcpFBkQ9KKYboL6wyDz6fUCjpFUD8";

async function runBridgeDiagnostic() {
    console.log("==================================================");
    console.log("    INITIALIZING SYSTEM HANDSHAKE WITH BRIDGE     ");
    console.log(`Target URL: ${BRIDGE_URL}`);
    console.log("==================================================");

    const client = new MDRSClient(BRIDGE_URL, ACCESS_TOKEN);

    console.log("\n[EXECUTION] Dispatching System Status Probe...");
    const systemStatus = await client.getSystemDiagnostics();

    if (systemStatus.success) {
        console.log("SUCCESS: Secure handshake established with MDRS Function.");
        console.log("Response Payload:", JSON.stringify(systemStatus.result ?? systemStatus.payload, null, 2));
    } else {
        console.error("FAILURE: Handshake execution failed.");
        console.error("Reason:", systemStatus.error);
    }

    console.log("\n[EXECUTION] Dispatching Shard 0 Probe...");
    const shardStatus = await client.probeShardHealth(0);
    console.log("Shard Probe Result:", JSON.stringify(shardStatus, null, 2));
}

runBridgeDiagnostic().catch((err) => {
    console.error("Unhandled execution exception:", err);
});
