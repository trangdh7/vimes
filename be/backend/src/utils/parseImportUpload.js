import * as XLSX from "xlsx";

function normalizeHeader(h) {
  return String(h ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

const COLUMN_ALIASES = {
  product_code: [
    "ma so",
    "ma hang",
    "ma",
    "product code",
    "code",
    "sku",
    "ma sp",
  ],
  product_name: [
    "ten hang",
    "ten san pham",
    "ten nhan hieu",
    "ten",
    "name",
    "product name",
    "mo ta",
  ],
  quantity: [
    "thuc nhap",
    "so luong thuc nhap",
    "so luong",
    "sl",
    "quantity",
    "qty",
  ],
  unit_price: ["don gia", "gia", "unit price", "price"],
  batch_number: ["so lo", "lo", "batch", "lot", "batch number"],
  expiry_date: [
    "han su dung",
    "han dung",
    "hsd",
    "expiry",
    "expiry date",
    "ngay het han",
  ],
};

function findColumnIndex(headers, aliases) {
  const normalized = headers.map((h) => normalizeHeader(h));
  for (const alias of aliases) {
    const a = normalizeHeader(alias);
    const idx = normalized.findIndex((h) => h === a || h.includes(a) || a.includes(h));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseNumber(val) {
  if (val === "" || val === null || val === undefined) return null;
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  const s = String(val).replace(/\s/g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseDateCell(val) {
  if (val === "" || val === null || val === undefined) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "number" && val > 20000 && val < 60000 && XLSX.SSF?.parse_date_code) {
    const d = XLSX.SSF.parse_date_code(val);
    if (d) {
      const dt = new Date(Date.UTC(d.y, d.m - 1, d.d));
      return dt.toISOString().slice(0, 10);
    }
  }
  const s = String(val).trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    const mo = Number(m[2]);
    const d = Number(m[1]);
    const iso = new Date(Date.UTC(y, mo - 1, d));
    if (!Number.isNaN(iso.getTime())) return iso.toISOString().slice(0, 10);
  }
  const isoTry = new Date(s);
  if (!Number.isNaN(isoTry.getTime())) return isoTry.toISOString().slice(0, 10);
  return null;
}

/**
 * @param {Buffer} buffer
 * @param {string} filename
 * @returns {{ rows: object[], parseErrors: { row: number, message: string }[] }}
 */
export function parseImportFileBuffer(buffer, filename) {
  const parseErrors = [];
  const ext = (filename.split(".").pop() || "").toLowerCase();
  if (!["xlsx", "xls", "csv"].includes(ext)) {
    throw new Error("UNSUPPORTED_FORMAT");
  }

  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    raw: false,
  });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("EMPTY_FILE");
  }
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (!matrix.length) {
    throw new Error("EMPTY_FILE");
  }

  const headers = matrix[0].map((h) => String(h ?? "").trim());
  const idxCode = findColumnIndex(headers, COLUMN_ALIASES.product_code);
  const idxName = findColumnIndex(headers, COLUMN_ALIASES.product_name);
  const idxQty = findColumnIndex(headers, COLUMN_ALIASES.quantity);
  const idxPrice = findColumnIndex(headers, COLUMN_ALIASES.unit_price);
  const idxBatch = findColumnIndex(headers, COLUMN_ALIASES.batch_number);
  const idxExp = findColumnIndex(headers, COLUMN_ALIASES.expiry_date);

  if (idxCode === -1 || idxQty === -1 || idxPrice === -1) {
    throw new Error("MISSING_COLUMNS");
  }

  const rows = [];
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r];
    if (!line || !line.some((c) => String(c ?? "").trim() !== "")) continue;

    const product_code = String(line[idxCode] ?? "").trim();
    const product_name =
      idxName !== -1 ? String(line[idxName] ?? "").trim() : "";
    const quantity = parseNumber(line[idxQty]);
    const unit_price = parseNumber(line[idxPrice]);
    const batch_number =
      idxBatch !== -1 ? String(line[idxBatch] ?? "").trim() || null : null;
    const expiry_raw = idxExp !== -1 ? line[idxExp] : "";
    const expiry_date = parseDateCell(expiry_raw);

    const rowNumber = r + 1;
    if (!product_code) {
      parseErrors.push({ row: rowNumber, message: "Thiếu mã sản phẩm" });
      continue;
    }
    if (quantity === null || quantity <= 0 || !Number.isInteger(quantity)) {
      parseErrors.push({
        row: rowNumber,
        message: "Số lượng phải là số nguyên dương",
      });
      continue;
    }
    if (unit_price === null || unit_price < 0) {
      parseErrors.push({
        row: rowNumber,
        message: "Đơn giá không hợp lệ",
      });
      continue;
    }

    rows.push({
      product_code,
      product_name: product_name || undefined,
      quantity,
      unit_price,
      batch_number,
      expiry_date,
      _rowNumber: rowNumber,
    });
  }

  return { rows, parseErrors };
}
