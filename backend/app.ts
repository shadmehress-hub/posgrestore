import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import helmet from "helmet";
import morgan from "morgan";
import cors from "cors";
import { isSpoofedBot } from "@arcjet/inspect";

import productRoutes from "./routes/productRoutes.ts";
import { sql } from "./config/db.ts";
import { aj, isArcjetConfigured } from "./lib/arcjet.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDistPath = path.resolve(__dirname, "../frontend/dist");

let dbInitPromise: Promise<void> | null = null;

export async function ensureDbInitialized(): Promise<void> {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS products (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          image VARCHAR(255) NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
    })().catch((err: unknown) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}

export async function arcjetProtectionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isArcjetConfigured || process.env.NODE_ENV === "test") {
    next();
    return;
  }

  try {
    const decision = await aj.protect(req, {
      requested: 1,
    });

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        res.status(429).json({
          success: false,
          error: "Too Many Requests",
          message: "Rate limit exceeded. Please wait a few seconds and try again.",
        });
      } else if (decision.reason.isBot()) {
        res.status(403).json({
          success: false,
          error: "Bot access denied",
          message: "Automated bot access is not permitted.",
        });
      } else {
        res.status(403).json({
          success: false,
          error: "Forbidden",
          message: "Request blocked by security policy.",
        });
      }
      return;
    }

    if (decision.results.some(isSpoofedBot)) {
      res.status(403).json({
        success: false,
        error: "Spoofed bot detected",
        message: "Spoofed bot signature detected.",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("Arcjet error:", error);
    next(error);
  }
}

export interface CreateAppOptions {
  enableStaticSpa?: boolean;
  enableArcjet?: boolean;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const isProduction = process.env.NODE_ENV === "production";
  const isTest = process.env.NODE_ENV === "test";
  const serveStaticSpa =
    options.enableStaticSpa ?? (isProduction && !process.env.VERCEL);

  const app = express();
  app.set("trust proxy", 1);

  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : undefined;

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:", "http:"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: isProduction
            ? ["'self'", "https:"]
            : ["'self'", "https:", "http:"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  if (!isTest) {
    app.use(morgan(isProduction ? "combined" : "dev"));
  }

  app.use(express.json({ limit: "16kb" }));
  app.use(cors(allowedOrigins ? { origin: allowedOrigins } : undefined));

  // Health check for deployment platforms (never rate-limited)
  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok" });
  });

  // Protect API routes with Arcjet + lazy DB schema initialization
  if (options.enableArcjet ?? true) {
    app.use("/api/products", arcjetProtectionMiddleware);
  }

  app.use(
    "/api/products",
    async (_req: Request, _res: Response, next: NextFunction) => {
      try {
        await ensureDbInitialized();
        next();
      } catch (err) {
        next(err);
      }
    },
    productRoutes
  );

  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ success: false, message: "API endpoint not found" });
  });

  // Serve static frontend build assets & SPA fallback on standalone Node deployments
  if (serveStaticSpa) {
    app.use(express.static(frontendDistPath));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(frontendDistPath, "index.html"));
    });
  }

  // Centralized JSON error handler (prevents HTML stack traces on malformed JSON or internal errors)
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
      if (
        typeof err === "object" &&
        err !== null &&
        "type" in err &&
        (err as { type?: string }).type === "entity.too.large"
      ) {
        res
          .status(413)
          .json({ success: false, message: "Request payload is too large." });
        return;
      }

      if (
        err instanceof SyntaxError &&
        "status" in err &&
        (err as { status?: number }).status === 400 &&
        "body" in err
      ) {
        res
          .status(400)
          .json({ success: false, message: "Invalid JSON payload." });
        return;
      }

      console.error("Unhandled server error:", err);
      res
        .status(500)
        .json({ success: false, message: "Internal Server Error" });
    }
  );

  return app;
}

export const app = createApp();
export default app;
