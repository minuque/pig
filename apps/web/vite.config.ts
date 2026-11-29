import { readFileSync } from "node:fs"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite"

import { webAliases } from "./vitest.shared.ts"

const gatewayTarget = process.env.GATEWAY_TARGET
const gatewayToken = process.env.GATEWAY_TOKEN
const { version } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string }

export default defineConfig({
  plugins: [vue()],
  define: {
    __PIG_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: webAliases,
  },
  server: {
    host: "127.0.0.1",
    port: 5555,
    strictPort: true,
    open: false,
    watch: {
      ignored: ["**/dist/**", "**/test-results/**", "**/playwright-report/**", "**/.git/**"],
    },
    ...(gatewayTarget
      ? {
          proxy: {
            "/api": {
              target: gatewayTarget,
              changeOrigin: true,
              ws: true,
              configure: (proxy) => {
                const stamp = (proxyReq: { setHeader(name: string, value: string): void }) => {
                  if (gatewayToken) proxyReq.setHeader("authorization", `Bearer ${gatewayToken}`)
                }

                proxy.on("proxyReq", stamp)
                proxy.on("proxyReqWs", stamp)
              },
            },
          },
        }
      : {}),
  },
})
