import { rgb } from "pdf-lib";
import { a4Page as pageSize, createBoardPdf, wrapPdfText } from "@/utils/boardPdf";

export interface ChecklistRow {
  cells: [string, string, string, string, string];
  completed: boolean;
}

const ink = rgb(0.10, 0.13, 0.18);
const muted = rgb(0.32, 0.37, 0.43);
const rule = rgb(0.82, 0.85, 0.88);
const margin = 44;

export async function makeTableChecklistPdf(
  title: string,
  headers: ChecklistRow["cells"],
  rows: ChecklistRow[],
) {
  const { document, font } = await createBoardPdf();
  const form = document.getForm();
  const width = pageSize[0] - 2 * margin;
  const columns = [0.37, 0.19, 0.17, 0.14, 0.13].map((share) => share * width);
  const offsets = columns.map((_, index) => margin + columns.slice(0, index).reduce((sum, column) => sum + column, 0));
  const pad = 7;
  const lineHeight = 13;
  const footer = margin + 18;
  document.setTitle(`${title} checklist`);
  let page = document.addPage(pageSize);
  let y = pageSize[1] - margin;

  function drawCells(cells: string[][], top: number, size: number, color: typeof ink) {
    cells.forEach((lines, index) => {
      lines.forEach((line, lineIndex) => page.drawText(line, {
        x: offsets[index] + pad + (index === 0 ? 17 : 0),
        y: top - pad - size - lineIndex * lineHeight,
        size,
        font,
        color,
      }));
    });
  }

  function cellLines(cells: ChecklistRow["cells"], size: number) {
    return cells.map((text, index) => wrapPdfText(text, font, size, columns[index] - 2 * pad - (index === 0 ? 17 : 0)));
  }

  function heading() {
    for (const line of wrapPdfText(title, font, 20, width).slice(0, 3)) {
      page.drawText(line, { x: margin, y, font, size: 20, color: ink });
      y -= 25;
    }
    const labels = cellLines(headers, 10);
    const height = Math.max(...labels.map((lines) => lines.length)) * lineHeight + 2 * pad;
    page.drawRectangle({ x: margin, y: y - height, width, height, color: rgb(0.91, 0.93, 0.95) });
    drawCells(labels, y, 10, ink);
    y -= height;
  }

  function nextPage() {
    page = document.addPage(pageSize);
    y = pageSize[1] - margin;
    heading();
  }

  heading();
  const firstRowTop = y;
  for (const [index, row] of rows.entries()) {
    const cells = cellLines(row.cells, 10);
    const count = Math.max(1, ...cells.map((lines) => lines.length));
    if (y - (count * lineHeight + 2 * pad) < footer && y < firstRowTop) nextPage();
    for (let first = 0; first < count;) {
      const capacity = Math.floor((y - footer - 2 * pad) / lineHeight);
      const length = Math.min(capacity, count - first);
      const height = length * lineHeight + 2 * pad;
      if (first === 0) {
        const checkbox = form.createCheckBox(`card-${index + 1}`);
        checkbox.addToPage(page, { x: margin + pad, y: y - pad - 11, width: 11, height: 11, borderColor: muted });
        if (row.completed) checkbox.check();
      }
      drawCells(cells.map((lines) => lines.slice(first, first + length)), y, 10, ink);
      y -= height;
      page.drawLine({ start: { x: margin, y }, end: { x: pageSize[0] - margin, y }, thickness: 0.5, color: rule });
      first += length;
      if (first < count) nextPage();
    }
  }

  const pages = document.getPages();
  for (const [index, sheet] of pages.entries()) {
    sheet.drawText(`Page ${index + 1} of ${pages.length}`, { x: margin, y: 24, size: 9, font, color: muted });
  }
  return document.save();
}
