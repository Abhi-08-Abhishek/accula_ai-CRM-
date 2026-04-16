import fs from "fs";
import * as pdfjs from "pdfjs-dist/build/pdf.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = false;

export async function extractTextFromPdf(filePath) {
  const buffer = fs.readFileSync(filePath);

  const loadingTask = pdfjs.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  let text = "";

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items.map((item) => item.str).join(" ");
    text += lines + "\n";
  }

  return text;
}
