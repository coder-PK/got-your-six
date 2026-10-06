import type { IncomingMessage } from "node:http";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { handleChat } from "./server/chat.js";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 200_000) req.destroy();
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

/** In development, serve /api/chat from the same code Vercel runs in production. */
function devChatApi(env: Record<string, string>): Plugin {
  return {
    name: "dev-chat-api",
    configureServer(server) {
      server.middlewares.use("/api/chat", async (req, res) => {
        res.setHeader("Content-Type", "application/json");
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: "bad_request" }));
          return;
        }
        let body: unknown = null;
        try {
          body = JSON.parse(await readBody(req));
        } catch {
          /* handleChat answers bad_request for a null body */
        }
        const result = await handleChat(body, req.socket.remoteAddress ?? "dev", {
          apiKey: env.ANTHROPIC_API_KEY,
          model: env.CHAT_MODEL,
        });
        res.statusCode = result.status;
        res.end(JSON.stringify(result.body));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [devChatApi(env)],
    test: {
      include: ["src/**/*.test.ts", "server/**/*.test.ts"],
    },
  };
});
