import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import react from "@vitejs/plugin-react";
import { type Server } from "http";
import { nanoid } from "nanoid";

const viteLogger = createLogger();

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const clientRoot = path.resolve(process.cwd(), "client");
  // Debug: confirm expected entry exists under configured root
  try {
    const entryPath = path.resolve(clientRoot, "src", "main.tsx");
    log(`Vite dev root: ${clientRoot}`);
    log(`Expecting entry: ${entryPath} (exists=${fs.existsSync(entryPath)})`);
  } catch {}
  const serverOptions = {
    middlewareMode: true,
    hmr: { 
      server,
      port: 5000,
      host: '127.0.0.1'
    },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    root: clientRoot,
    configFile: false,
    plugins: [
      react(),
    ],
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(process.cwd(), "client", "src"),
        "@shared": path.resolve(process.cwd(), "shared"),
        "@assets": path.resolve(process.cwd(), "attached_assets"),
      },
    },
    server: serverOptions,
    // Allow imports from project root (e.g., @shared) when root is client/
    // This mirrors typical Vite config behavior
    // @ts-ignore - Vite runtime option
    fs: {
      allow: [process.cwd()],
    },
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const basePath = process.cwd();
      const clientTemplate = path.resolve(
        basePath,
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  // Always use process.cwd() for production builds
  const basePath = process.cwd();
  const distPath = path.resolve(basePath, "dist", "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
