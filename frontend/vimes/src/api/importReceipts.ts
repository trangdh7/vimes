const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:5000";

export type UploadParseError = { row: number; message: string };

export type ReceiptPrefill = {
  donVi?: string;
  boPhan?: string;
  so?: string;
  ngay?: string;
  thang?: string;
  nam?: string;
  nguoiGiao?: string;
  theoSo?: string;
  ngayTheo?: string;
  thangTheo?: string;
  namTheo?: string;
  cuaCo?: string;
  nhapTaiKho?: string;
  diaDiem?: string;
};

export type UploadItemRow = {
  product_code: string;
  product_id: number | null;
  product_name: string | null;
  unit: string | null;
  quantity: number;
  unit_price: number;
  batch_number: string | null;
  expiry_date: string | null;
  row: number;
  matched: boolean;
};

export type UploadResponse = {
  items: UploadItemRow[];
  parseErrors: UploadParseError[];
  unknownProductCodes: string[];
  receiptPrefill?: ReceiptPrefill;
};

export async function uploadImportReceiptFile(file: File): Promise<UploadResponse> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/import-receipts/upload`, {
    method: "POST",
    body: fd,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & Partial<UploadResponse>;
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : `Upload thất bại (${res.status})`);
  }
  return data as UploadResponse;
}

export type CreateReceiptItem = {
  product_id?: number;
  product_code?: string;
  batch_number?: string | null;
  expiry_date?: string | null;
  quantity: number;
  unit_price: number;
};

export type CreateReceiptBody = {
  code: string;
  import_date: string;
  supplier_id: number;
  warehouse_id: number;
  created_by: number;
  note?: string | null;
  items: CreateReceiptItem[];
};

export type CreateReceiptResponse = {
  receipt: Record<string, unknown>;
  items: unknown[];
};

export async function createImportReceipt(body: CreateReceiptBody): Promise<CreateReceiptResponse> {
  const res = await fetch(`${API_BASE}/import-receipts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; detail?: string } & Partial<CreateReceiptResponse>;
  if (!res.ok) {
    const msg = [data.error, data.detail].filter(Boolean).join(" — ") || `Lưu thất bại (${res.status})`;
    throw new Error(msg);
  }
  return data as CreateReceiptResponse;
}
