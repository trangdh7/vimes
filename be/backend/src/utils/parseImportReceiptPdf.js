import pdf from "pdf-parse/lib/pdf-parse.js";

function normalizeSpace(s) {
  return String(s ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseNumber(s) {
  if (s == null) return null;
  const cleaned = String(s).replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Parse PDF text exported from "Phiếu nhập kho" and return rows shape
 * compatible with parseImportFileBuffer().
 */
export async function parseImportReceiptPdfBuffer(buffer) {
  const out = await pdf(buffer);
  const text = normalizeSpace(out?.text ?? "");
  if (!text) throw new Error("PDF_NO_TEXT");

  const parseErrors = [];
  const rows = [];

  // Try to recover line-like blocks from original text.
  const rawLines = String(out?.text ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Heuristic: item row often starts with STT then has code + quantity + unit_price + total.
  // Example pattern from printed form:
  // 1 AAAAA AA CÁI 1 3 3 222222222 666.666.666
  const itemRegex =
    /^(\d+)\s+(.+?)\s+([A-Za-z0-9._/-]+)\s+([^\s]+)\s+(\d+)\s+(\d+)\s+(\d+)\s+([\d.,]+)\s+([\d.,]+)$/;

  for (let i = 0; i < rawLines.length; i++) {
    const line = normalizeSpace(rawLines[i]);
    const m = line.match(itemRegex);
    if (!m) continue;

    const product_code = m[3];
    const product_name = m[2];
    const quantity = parseNumber(m[6]); // prefer "Thực nhập"
    const unit_price = parseNumber(m[8]);

    if (!product_code) {
      parseErrors.push({ row: i + 1, message: "Thiếu mã sản phẩm" });
      continue;
    }
    if (quantity == null || quantity <= 0 || !Number.isInteger(quantity)) {
      parseErrors.push({
        row: i + 1,
        message: "Số lượng phải là số nguyên dương",
      });
      continue;
    }
    if (unit_price == null || unit_price < 0) {
      parseErrors.push({ row: i + 1, message: "Đơn giá không hợp lệ" });
      continue;
    }

    rows.push({
      product_code,
      product_name,
      quantity,
      unit_price,
      batch_number: null,
      expiry_date: null,
      _rowNumber: i + 1,
    });
  }

  if (!rows.length) {
    throw new Error("PDF_UNSUPPORTED_LAYOUT");
  }

  return { rows, parseErrors };
}
