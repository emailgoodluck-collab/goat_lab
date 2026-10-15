import { onRequest } from "firebase-functions/v2/https";
import app from "./lib/server.js";

export const api = onRequest({ region: "us-central1", maxInstances: 5 }, app);
