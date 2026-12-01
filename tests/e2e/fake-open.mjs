// Stands in for the file manager and other programs the server opens in roundtrip.mjs: logs the arguments it got.
import { appendFileSync } from "node:fs";

appendFileSync(process.env.FAKE_OPEN_LOG, `${JSON.stringify(process.argv.slice(2))}\n`);
