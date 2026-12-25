import { cpSync, existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { DATA_BASE_PATH } from "../shared/constants";

const DATA_DIR = fileURLToPath(new URL("./processed", import.meta.url));

/**
 * Serve the committed processed data under DATA_BASE_PATH.
 * Dev: middleware reads from this slice's data/processed folder.
 * Build: copies the same folder to dist/soccer-depth/data.
 */
export default function soccerDepthData(): AstroIntegration {
  return {
    name: "soccer-depth-data",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(DATA_BASE_PATH, (req, res, next) => {
          const rawPath = decodeURIComponent(
            (req.url ?? "/").split("?")[0] ?? "/",
          );
          if (!rawPath || rawPath === "/") return next();
          const filePath = path.resolve(DATA_DIR, `.${rawPath}`);
          if (
            !filePath.startsWith(`${DATA_DIR}${path.sep}`) ||
            !existsSync(filePath) ||
            !statSync(filePath).isFile()
          ) {
            return next();
          }
          res.setHeader(
            "Content-Type",
            filePath.endsWith(".json")
              ? "application/json; charset=utf-8"
              : "application/octet-stream",
          );
          res.end(readFileSync(filePath));
        });
      },
      "astro:build:done": ({ dir }) => {
        cpSync(
          DATA_DIR,
          path.join(fileURLToPath(dir), DATA_BASE_PATH.replace(/^\/+/, "")),
          { recursive: true },
        );
      },
    },
  };
}
