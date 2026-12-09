
// @ts-ignore - Import parser implementation directly to avoid package debug mode
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export async function extractTextFromFile(
  file: Express.Multer.File
): Promise<string> {
  let extractedText = "";

  if (file.mimetype === "application/pdf") {
    const pdfData = await pdfParse(file.buffer);
    extractedText = pdfData.text;
  } else if (file.mimetype === "text/plain") {
    extractedText = file.buffer.toString("utf-8");
  } else {
    throw new Error("Unsupported file type");
  }

  const cleanedText = extractedText.trim();

  if (!cleanedText) {
    throw new Error("No readable text found in the uploaded file");
  }

  return cleanedText;
}
