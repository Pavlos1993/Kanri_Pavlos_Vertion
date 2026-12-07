import { PDFDocument, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import fontUrl from "@/assets/fonts/DejaVuSans.ttf?url";

export const a4Page: [number, number] = [595.28, 841.89];

export async function createBoardPdf() {
  const loadedFont = await fetch(fontUrl);
  if (!loadedFont.ok) throw new Error("Could not load the PDF font.");
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(await loadedFont.arrayBuffer(), { subset: true });
  return { document, font };
}

export function wrapPdfText(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (font.widthOfTextAtSize(line + char, size) > width) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}
