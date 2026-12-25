
import "dotenv/config";

import app from "./app.js";
import multer from "multer";
import type { Request, Response, NextFunction } from "express";

// Global error handler for file uploads
app.use((
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "File size must not exceed 5 MB"
        : "File upload limit exceeded";

    return res.status(400).json({
      success: false,
      message,
    });
  }

  if (
    err instanceof Error &&
    err.message === "Only PDF and TXT files are allowed"
  ) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  console.error("Global error:", err);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
