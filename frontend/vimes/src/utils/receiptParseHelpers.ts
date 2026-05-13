import type { ReceiptPrefill } from "../api/importReceipts";

export function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseItemLine(line: string): {
  product_code: string;
  product_name: string;
  unit: string | null;
  quantity: number;
  unit_price: number;
} | null {
  const normalized = line
    .replace(/[|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return null;

  const tokens = normalized.split(" ");
  if (tokens.length < 6) return null;

  const codeIdx = tokens.findIndex(
    (t) => /[A-Za-z]/.test(t) && /[0-9]/.test(t) && /^[A-Za-z0-9._/-]{2,}$/.test(t)
  );
  if (codeIdx < 0) return null;

  const numberTokens = tokens
    .map((t) => ({ t, n: parseNumber(t) }))
    .filter((x) => x.n != null) as Array<{ t: string; n: number }>;
  if (numberTokens.length < 4) return null;

  const quantity = numberTokens[numberTokens.length - 4]?.n ?? null;
  const unit_price = numberTokens[numberTokens.length - 2]?.n ?? null;
  if (quantity == null || unit_price == null) return null;
  if (!Number.isInteger(quantity) || quantity <= 0 || unit_price < 0) return null;

  const product_code = tokens[codeIdx];
  const product_name = tokens.slice(1, codeIdx).join(" ").trim();
  const unit = tokens[codeIdx + 1] ? tokens[codeIdx + 1] : null;
  if (!product_name) return null;

  return { product_code, product_name, unit, quantity, unit_price };
}

function extractAfterLabel(lines: string[], labelRegex: RegExp): string {
  for (const line of lines) {
    const m = line.match(labelRegex);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

export function extractReceiptPrefill(lines: string[]): ReceiptPrefill {
  const normalized = lines.map((x) => x.replace(/\s+/g, " ").trim());
  const fullText = normalized.join(" ");
  const result: ReceiptPrefill = {};

  result.donVi = extractAfterLabel(normalized, /^Đơn vị:\s*(.+)$/i);
  result.boPhan = extractAfterLabel(normalized, /^Bộ phận:\s*(.+)$/i);
  result.so = extractAfterLabel(normalized, /^Số:\s*(.+)$/i);
  result.nguoiGiao = extractAfterLabel(
    normalized,
    /^-?\s*Họ và tên người giao:\s*(.+)$/i
  );

  const dateM = fullText.match(/Ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{2,4})/i);
  if (dateM) {
    result.ngay = dateM[1];
    result.thang = dateM[2];
    result.nam = dateM[3];
  }

  const theoM = fullText.match(
    /-?\s*Theo\s+(.+?)\s+ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{2,4})\s+của\s+(.+?)(?=\s+Nhập tại kho:|$)/i
  );
  if (theoM) {
    result.theoSo = theoM[1].trim();
    result.ngayTheo = theoM[2];
    result.thangTheo = theoM[3];
    result.namTheo = theoM[4];
    result.cuaCo = theoM[5].trim();
  }

  const khoM = fullText.match(/Nhập tại kho:\s*(.+?)\s+địa điểm:\s*(.+?)(?=\s+S T T|\s+Số lượng|$)/i);
  if (khoM) {
    result.nhapTaiKho = khoM[1].trim();
    result.diaDiem = khoM[2].trim();
  }

  return result;
}
