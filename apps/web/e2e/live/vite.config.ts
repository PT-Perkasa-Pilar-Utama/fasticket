import { mergeConfig } from "vitest/config";
import base from "../../vite.config.ts";
export default mergeConfig(base, {
  server: {
    host: "127.0.0.1",
    port: 6174,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:3301" },
  },
});
