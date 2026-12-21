import app from "./app";
import { initDb } from "./config/db";
import { env } from "./config/env";

async function startServer(): Promise<void> {
  try {
    await initDb();
    app.listen(env.port, () => {
      console.log(`Server is running on port ${env.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
