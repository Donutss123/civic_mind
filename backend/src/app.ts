
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import reportsRoutes from "./routes/reports.routes";
import categoriesRoutes from "./routes/categories.routes";
import usersRoutes from "./routes/users.routes";

const app = express();

// Daftar alamat frontend yang diizinkan mengakses backend
const allowedOrigins = [
  "http://localhost:5173",
  process.env.VITE_API_URL,
].filter((origin): origin is string => Boolean(origin));

app.use(
  cors({
    origin: (origin, callback) => {
      // Mengizinkan request tanpa origin, misalnya dari Postman atau curl
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
  })
);

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/users", usersRoutes);

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "CivicMind API is running",
  });
});

export default app;
