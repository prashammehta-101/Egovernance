import "./config/env.js";
import express, { json } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import authRouter from "./routes/auth.js";
import uploadRouter from "./routes/upload.js";

const app = express();
const frontendUrl = process.env.FRONTEND_URL;

if (!frontendUrl) {
  throw new Error("FRONTEND_URL must be defined in backend/.env.");
}

app.use(helmet());
app.use(cors({ origin: frontendUrl }));
app.use(json());

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use(limiter);

app.use("/api/auth", authRouter);
app.use("/api/upload", uploadRouter);

app.get("/", (_, res) => res.json({ message: "E-Governance Backend Running" }));

export default app;
