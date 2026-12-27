import "dotenv/config";
import { app, ensureDbInitialized } from "./app.ts";

const PORT = Number(process.env.PORT) || 3000;

ensureDbInitialized()
  .then(() => {
    console.log("Database initialized successfully");
    app.listen(PORT, (err?: Error) => {
      if (err) {
        console.error("Failed to start server:", err);
        process.exit(1);
      }
      console.log(`Server is running on port: ${PORT}`);
    });
  })
  .catch((err: unknown) => {
    console.error("Error initDB:", err);
    process.exit(1);
  });
