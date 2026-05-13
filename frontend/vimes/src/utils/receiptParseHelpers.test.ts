import { describe, expect, it } from "vitest";
import {
  extractReceiptPrefill,
  parseItemLine,
  parseNumber,
} from "./receiptParseHelpers";

describe("parseNumber", () => {
  it("parses vi-VN formatted numeric string", () => {
    expect(parseNumber("299.997")).toBe(299997);
    expect(parseNumber("100,5")).toBe(100.5);
  });

  it("returns null for invalid input", () => {
    expect(parseNumber("abc")).toBeNull();
  });
});

describe("parseItemLine", () => {
  it("parses a receipt row line", () => {
    const line = "1 Bơm tiêm BT12 Cái 1 23 1 100000 100.000";
    expect(parseItemLine(line)).toEqual({
      product_code: "BT12",
      product_name: "Bơm tiêm",
      unit: "Cái",
      quantity: 23,
      unit_price: 100000,
    });
  });

  it("returns null when line is not an item row", () => {
    expect(parseItemLine("PHIẾU NHẬP KHO")).toBeNull();
  });
});

describe("extractReceiptPrefill", () => {
  it("extracts header fields from OCR lines", () => {
    const lines = [
      "Đơn vị: Vimes",
      "Bộ phận: KhoVI-HN",
      "Số: 12453",
      "Ngày 11 tháng 3 năm 2026",
      "- Họ và tên người giao: Đinh Công Tùng",
      "- Theo 1 ngày 22 tháng 3 năm 2026 của Bệnh viện Vimes",
      "Nhập tại kho: GH201 địa điểm: Vimes",
    ];

    expect(extractReceiptPrefill(lines)).toMatchObject({
      donVi: "Vimes",
      boPhan: "KhoVI-HN",
      so: "12453",
      ngay: "11",
      thang: "3",
      nam: "2026",
      nguoiGiao: "Đinh Công Tùng",
      theoSo: "1",
      ngayTheo: "22",
      thangTheo: "3",
      namTheo: "2026",
      cuaCo: "Bệnh viện Vimes",
      nhapTaiKho: "GH201",
      diaDiem: "Vimes",
    });
  });
});
