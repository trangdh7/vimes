import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import Tesseract from "tesseract.js";
import type { UploadResponse } from "../api/importReceipts";
import { extractReceiptPrefill, parseItemLine } from "./receiptParseHelpers";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function parsePdfByOcr(file: File): Promise<UploadResponse> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;

  const parseErrors: { row: number; message: string }[] = [];
  const items: UploadResponse["items"] = [];
  const allLines: string[] = [];

  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const viewport = page.getViewport({ scale: 3 });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const ocr = await Tesseract.recognize(canvas, "eng+vie");
    const lines = ocr.data.text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    allLines.push(...lines);

    for (let i = 0; i < lines.length; i++) {
      const parsed = parseItemLine(lines[i]);
      if (!parsed) continue;
      const { product_code, product_name, unit, quantity, unit_price } = parsed;
      const row = i + 1;

      items.push({
        product_code,
        product_id: null,
        product_name,
        unit,
        quantity,
        unit_price,
        batch_number: null,
        expiry_date: null,
        row,
        matched: false,
      });
    }
  }

  if (!items.length) {
    throw new Error(
      "PDF_OCR_NO_ITEMS: OCR không bắt được dòng bảng hàng. Hãy dùng PDF rõ nét hơn hoặc file Excel/CSV."
    );
  }

  const unknownProductCodes = [...new Set(items.map((x) => x.product_code))];
  const receiptPrefill = extractReceiptPrefill(allLines);
  return { items, parseErrors, unknownProductCodes, receiptPrefill };
}
