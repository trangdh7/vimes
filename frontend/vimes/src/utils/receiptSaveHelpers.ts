import type { CreateReceiptBody, CreateReceiptItem } from "../api/importReceipts";

export type SaveRowInput = {
  maHieu: string;
  soLuongThucNhap: number | "";
  donGia: number | "";
  productId?: number;
};

export function toIsoImportDate(day: string, month: string, year: string): string | null {
  const d = Number.parseInt(day, 10);
  const m = Number.parseInt(month, 10);
  let y = Number.parseInt(year, 10);
  if (!Number.isFinite(d) || !Number.isFinite(m) || !Number.isFinite(y)) return null;
  if (y < 100) y += 2000;
  if (d < 1 || d > 31 || m < 1 || m > 12) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  const mm = String(m).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  return `${y}-${mm}-${dd}`;
}

export function buildCreateReceiptPayload(params: {
  code: string;
  ngay: string;
  thang: string;
  nam: string;
  note: string | null;
  supplier_id: number;
  warehouse_id: number;
  created_by: number;
  rows: SaveRowInput[];
}): CreateReceiptBody {
  const code = params.code.trim();
  if (!code) throw new Error("Nhập mã phiếu ở ô Số.");

  let import_date = toIsoImportDate(params.ngay, params.thang, params.nam);
  if (!import_date) import_date = new Date().toISOString().slice(0, 10);

  const items: CreateReceiptItem[] = [];
  for (const r of params.rows) {
    const pcode = r.maHieu.trim();
    if (!pcode) continue;
    if (r.soLuongThucNhap === "" || r.donGia === "") continue;

    const qty = Number(r.soLuongThucNhap);
    const price = Number(r.donGia);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new Error(`Số lượng thực nhập phải là số nguyên dương (mã ${pcode}).`);
    }
    if (!Number.isFinite(price) || price < 0) {
      throw new Error(`Đơn giá không hợp lệ (mã ${pcode}).`);
    }

    const item: CreateReceiptItem = { quantity: qty, unit_price: price };
    if (r.productId != null && r.productId > 0) item.product_id = r.productId;
    else item.product_code = pcode;
    items.push(item);
  }

  if (!items.length) {
    throw new Error("Cần ít nhất một dòng có mã, số lượng thực nhập và đơn giá.");
  }

  return {
    code,
    import_date,
    supplier_id: params.supplier_id,
    warehouse_id: params.warehouse_id,
    created_by: params.created_by,
    note: params.note,
    items,
  };
}
