import { loadEnv } from "vite";
import { cwd } from "node:process";

// A public release without FinPay settings would silently disable client lookup.
const env = loadEnv("production", cwd());
const url = env.VITE_FINPAY_API_URL || env.VITE_API_URL;
const keys = env.VITE_FINPAY_LOOKUP_KEYS || env.VITE_FINPAY_LOOKUP_KEY || env.VITE_FINPAY_LOOKUP_TOKEN;
if (!url?.trim() || !keys?.split(",").some(key => key.trim())) {
  throw Error("FinPay lookup is not configured. Set the production API URL and public lookup configuration before generating docs/. Existing files have not been changed.");
}
