import { describe, expect, it } from "vitest";
import { buildCreateReceiptPayload, toIsoImportDate } from "./receiptSaveHelpers";

describe("toIsoImportDate", () => {
  it("formats valid d/m/y", () => {
    expect(toIsoImportDate("11", "3", "2026")).toBe("2026-03-11");
  });

  it("returns null for invalid date", () => {
    expect(toIsoImportDate("31", "2", "2026")).toBeNull();
  });
});

describe("buildCreateReceiptPayload", () => {
  it("builds payload with product_id when available", () => {
    const payload = buildCreateReceiptPayload({
      code: "  PNK-001  ",
      ngay: "11",
      thang: "3",
      nam: "2026",
      note: "ghi chu",
      supplier_id: 1,
      warehouse_id: 1,
      created_by: 1,
      rows: [
        { maHieu: "BT12", soLuongThucNhap: 23, donGia: 100000, productId: 5 },
      ],
    });

    expect(payload).toMatchObject({
      code: "PNK-001",
      import_date: "2026-03-11",
      supplier_id: 1,
      warehouse_id: 1,
      created_by: 1,
      items: [{ product_id: 5, quantity: 23, unit_price: 100000 }],
    });
  });

  it("falls back to product_code if productId missing", () => {
    const payload = buildCreateReceiptPayload({
      code: "PNK-002",
      ngay: "a",
      thang: "b",
      nam: "c",
      note: null,
      supplier_id: 1,
      warehouse_id: 1,
      created_by: 1,
      rows: [{ maHieu: "T182", soLuongThucNhap: 2, donGia: 299997 }],
    });

    expect(payload.items[0]).toMatchObject({
      product_code: "T182",
      quantity: 2,
      unit_price: 299997,
    });
  });

  it("throws when code is missing", () => {
    expect(() =>
      buildCreateReceiptPayload({
        code: " ",
        ngay: "1",
        thang: "1",
        nam: "2026",
        note: null,
        supplier_id: 1,
        warehouse_id: 1,
        created_by: 1,
        rows: [{ maHieu: "T182", soLuongThucNhap: 2, donGia: 299997 }],
      })
    ).toThrow("Nhập mã phiếu ở ô Số.");
  });

  it("throws for invalid quantity", () => {
    expect(() =>
      buildCreateReceiptPayload({
        code: "PNK-003",
        ngay: "1",
        thang: "1",
        nam: "2026",
        note: null,
        supplier_id: 1,
        warehouse_id: 1,
        created_by: 1,
        rows: [{ maHieu: "T182", soLuongThucNhap: 0, donGia: 1000 }],
      })
    ).toThrow("Số lượng thực nhập phải là số nguyên dương (mã T182).");
  });

  it("throws when no valid item rows", () => {
    expect(() =>
      buildCreateReceiptPayload({
        code: "PNK-004",
        ngay: "1",
        thang: "1",
        nam: "2026",
        note: null,
        supplier_id: 1,
        warehouse_id: 1,
        created_by: 1,
        rows: [{ maHieu: "", soLuongThucNhap: "", donGia: "" }],
      })
    ).toThrow("Cần ít nhất một dòng có mã, số lượng thực nhập và đơn giá.");
  });
});
