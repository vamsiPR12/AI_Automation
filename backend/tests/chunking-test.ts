
import { splitTextIntoChunks } from "../src/services/document-chunking.service.js";

const shortText = "This is a short document.";

const longText = Array.from(
  { length: 100 },
  (_, i) => `This is sentence number ${i + 1}.`
).join(" ");

const chunks = splitTextIntoChunks(longText);

console.log("Short document:");
console.log(splitTextIntoChunks(shortText));

console.log("\nLong document:");
console.log("Total chunks:", chunks.length);

chunks.forEach((chunk) => {
  console.log({
    chunkIndex: chunk.chunkIndex,
    length: chunk.content.length,
    content: chunk.content.slice(0, 80),
  });
});

console.log(
  "\nAll chunks within 1000 characters:",
  chunks.every((chunk) => chunk.content.length <= 1000)
);
