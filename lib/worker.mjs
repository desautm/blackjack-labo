import { parentPort } from "node:worker_threads";
import { score } from "./strategy.mjs";
parentPort.on("message", (jobs) => parentPort.postMessage(jobs.map(score)));
