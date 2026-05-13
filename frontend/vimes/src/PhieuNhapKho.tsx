import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    createImportReceipt,
    type ReceiptPrefill,
    type UploadResponse,
} from "./api/importReceipts";
import { toast } from "react-toastify";
import { buildCreateReceiptPayload } from "./utils/receiptSaveHelpers";

interface HangHoa {
    id: string;
    stt: string;
    ten: string;
    maHieu: string;
    donVi: string;
    soLuongTheoTinH: number | "";
    soLuongTheoChungTu: number | "";
    soLuongThucNhap: number | "";
    donGia: number | "";
    thanhTien: number;
    productId?: number;
}

const emptyRow = (): HangHoa => ({
    id: Math.random().toString(36).slice(2),
    stt: "",
    ten: "",
    maHieu: "",
    donVi: "",
    soLuongTheoTinH: "",
    soLuongTheoChungTu: "",
    soLuongThucNhap: "",
    donGia: "",
    thanhTien: 0,
});

function formatVND(n: number): string {
    if (!n) return "";
    return n.toLocaleString("vi-VN") + " đ";
}

function normalizeCurrencyInput(raw: string): string {
    return raw.replace(/[^\d]/g, "");
}

function numberToVietnamese(n: number): string {
    if (!Number.isFinite(n) || n <= 0) return "";
    const digits = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
    const units = ["", " nghìn", " triệu", " tỷ", " nghìn tỷ"];

    const readThree = (num: number, full: boolean): string => {
        const hundred = Math.floor(num / 100);
        const ten = Math.floor((num % 100) / 10);
        const one = num % 10;
        let out = "";

        if (full || hundred > 0) out += `${digits[hundred]} trăm`;
        if (ten > 1) {
            out += ` ${digits[ten]} mươi`;
            if (one === 1) out += " mốt";
            else if (one === 5) out += " lăm";
            else if (one > 0) out += ` ${digits[one]}`;
        } else if (ten === 1) {
            out += " mười";
            if (one === 5) out += " lăm";
            else if (one > 0) out += ` ${digits[one]}`;
        } else if (ten === 0 && one > 0) {
            if (full || hundred > 0) out += " lẻ";
            if (one === 5 && (full || hundred > 0)) out += " năm";
            else out += ` ${digits[one]}`;
        }
        return out.trim();
    };

    const groups: number[] = [];
    let x = Math.floor(n);
    while (x > 0) {
        groups.push(x % 1000);
        x = Math.floor(x / 1000);
    }

    let parts: string[] = [];
    for (let i = groups.length - 1; i >= 0; i--) {
        const g = groups[i];
        if (g === 0) continue;
        const full = i < groups.length - 1;
        const read = readThree(g, full);
        if (read) parts.push(`${read}${units[i]}`);
    }

    const text = parts.join(" ").replace(/\s+/g, " ").trim();
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

function parsePositiveInt(value: string | undefined): number | null {
    const n = Number.parseInt(value ?? "", 10);
    return Number.isInteger(n) && n > 0 ? n : null;
}

function rowsFromUpload(items: UploadResponse["items"]): HangHoa[] {
    return items.map((it, idx) => {
        const qty = it.quantity;
        const price = it.unit_price;
        return {
            id: Math.random().toString(36).slice(2),
            stt: String(idx + 1),
            ten: it.product_name ?? "",
            maHieu: it.product_code,
            donVi: it.unit ?? "",
            soLuongTheoTinH: "",
            soLuongTheoChungTu: "",
            soLuongThucNhap: qty,
            donGia: price,
            thanhTien: qty * price,
            productId: it.product_id ?? undefined,
        };
    });
}

function applyPrefill(prefill: ReceiptPrefill | undefined, setters: {
    setDonVi: (v: string) => void;
    setBoPhan: (v: string) => void;
    setSo: (v: string) => void;
    setNgay: (v: string) => void;
    setThang: (v: string) => void;
    setNam: (v: string) => void;
    setNguoiGiao: (v: string) => void;
    setTheoSo: (v: string) => void;
    setNgayTheo: (v: string) => void;
    setThangTheo: (v: string) => void;
    setNamTheo: (v: string) => void;
    setCuaCo: (v: string) => void;
    setNhapTaiKho: (v: string) => void;
    setDiaDiem: (v: string) => void;
}) {
    if (!prefill) return;
    if (prefill.donVi) setters.setDonVi(prefill.donVi);
    if (prefill.boPhan) setters.setBoPhan(prefill.boPhan);
    if (prefill.so) setters.setSo(prefill.so);
    if (prefill.ngay) setters.setNgay(prefill.ngay);
    if (prefill.thang) setters.setThang(prefill.thang);
    if (prefill.nam) setters.setNam(prefill.nam);
    if (prefill.nguoiGiao) setters.setNguoiGiao(prefill.nguoiGiao);
    if (prefill.theoSo) setters.setTheoSo(prefill.theoSo);
    if (prefill.ngayTheo) setters.setNgayTheo(prefill.ngayTheo);
    if (prefill.thangTheo) setters.setThangTheo(prefill.thangTheo);
    if (prefill.namTheo) setters.setNamTheo(prefill.namTheo);
    if (prefill.cuaCo) setters.setCuaCo(prefill.cuaCo);
    if (prefill.nhapTaiKho) setters.setNhapTaiKho(prefill.nhapTaiKho);
    if (prefill.diaDiem) setters.setDiaDiem(prefill.diaDiem);
}

export default function PhieuNhapKho() {
    const [donVi, setDonVi] = useState("");
    const [boPhan, setBoPhan] = useState("");
    const [ngay, setNgay] = useState("");
    const [thang, setThang] = useState("");
    const [nam, setNam] = useState("");
    const [so, setSo] = useState("");
    const [no, setNo] = useState("");
    const [co, setCo] = useState("");
    const [nguoiGiao, setNguoiGiao] = useState("");
    const [theoSo, setTheoSo] = useState("");
    const [ngayTheo, setNgayTheo] = useState("");
    const [thangTheo, setThangTheo] = useState("");
    const [namTheo, setNamTheo] = useState("");
    const [cuaCo, setCuaCo] = useState("");
    const [nhapTaiKho, setNhapTaiKho] = useState("");
    const [diaDiem, setDiaDiem] = useState("");
    const [tongTienChu, setTongTienChu] = useState("");
    const [soChungTuGoc, setSoChungTuGoc] = useState("");
    const [nguoiLap, setNguoiLap] = useState("");
    const [nguoiGiaoHang, setNguoiGiaoHang] = useState("");
    const [thuKho, setThuKho] = useState("");
    const [keToan, setKeToan] = useState("");
    const [rows, setRows] = useState<HangHoa[]>([emptyRow(), emptyRow()]);
    const navigate = useNavigate();
    const location = useLocation();

    const [saving, setSaving] = useState(false);
    const [saveErr, setSaveErr] = useState("");
    const defaultSupplierId = parsePositiveInt(import.meta.env.VITE_DEFAULT_SUPPLIER_ID) ?? 1;
    const defaultWarehouseId = parsePositiveInt(import.meta.env.VITE_DEFAULT_WAREHOUSE_ID) ?? 1;
    const defaultCreatedBy = parsePositiveInt(import.meta.env.VITE_DEFAULT_CREATED_BY) ?? 1;

    useEffect(() => {
        const st = location.state as { uploadResult?: UploadResponse } | null;
        const upload = st?.uploadResult;
        const items = upload?.items;
        if (!items?.length) return;
        setRows(rowsFromUpload(items));
        applyPrefill(upload?.receiptPrefill, {
            setDonVi,
            setBoPhan,
            setSo,
            setNgay,
            setThang,
            setNam,
            setNguoiGiao,
            setTheoSo,
            setNgayTheo,
            setThangTheo,
            setNamTheo,
            setCuaCo,
            setNhapTaiKho,
            setDiaDiem,
        });
        navigate(location.pathname, { replace: true, state: {} });
    }, [location.state, location.pathname, navigate]);

    const updateRow = (id: string, field: keyof HangHoa, value: string | number) => {
        setRows((prev) =>
            prev.map((r) => {
                if (r.id !== id) return r;
                const updated = { ...r, [field]: value } as HangHoa;
                if (field === "maHieu") updated.productId = undefined;
                const qty = Number(updated.soLuongThucNhap) || 0;
                const price = Number(updated.donGia) || 0;
                updated.thanhTien = qty * price;
                return updated;
            })
        );
    };

    const addRow = () => setRows((p) => [...p, emptyRow()]);
    const removeRow = (id: string) => setRows((p) => p.filter((r) => r.id !== id));

    const tongCong = rows.reduce((s, r) => s + (r.thanhTien || 0), 0);
    useEffect(() => {
        if (tongCong <= 0) {
            setTongTienChu("");
            return;
        }
        setTongTienChu(`${numberToVietnamese(tongCong)} đồng`);
    }, [tongCong]);

    const inputCls = {
        background: "transparent",
        border: "none",
        borderBottom: "1px solid #bbb",
        outline: "none",
        width: "100%",
        fontFamily: "inherit",
        fontSize: "13px",
        padding: "2px 4px",
        color: "var(--color-text-primary)",
    } as React.CSSProperties;

    const cellInputCls = {
        background: "transparent",
        border: "none",
        outline: "none",
        width: "100%",
        fontFamily: "inherit",
        fontSize: "12px",
        textAlign: "center" as const,
        padding: "2px",
        color: "var(--color-text-primary)",
    } as React.CSSProperties;

    return (
        <div style={{ maxWidth: 860, margin: "0 auto", padding: "24px 16px", fontFamily: "'Times New Roman', Times, serif", backgroundColor: "#fff", color: "#000" }}>
            <h2 className="sr-only">Phiếu nhập kho - VIMES</h2>

            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 13 }}>
                <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                        <span>Đơn vị:</span>
                        <input value={donVi} onChange={e => setDonVi(e.target.value)} style={{ ...inputCls, width: 180 }} placeholder="........................" />
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "baseline", marginTop: 6 }}>
                        <span>Bộ phận:</span>
                        <input value={boPhan} onChange={e => setBoPhan(e.target.value)} style={{ ...inputCls, width: 180 }} placeholder="........................" />
                    </div>
                </div>
                <div style={{ textAlign: "center", fontSize: 12, color: "var(--color-text-secondary)" }}>
                    <div style={{ fontWeight: 500 }}>Mẫu số 01 - VT</div>
                    <div>(Ban hành theo Thông tư số 200/2014/TT-BTC</div>
                    <div>Ngày 22/12/2014 của Bộ Tài chính)</div>
                </div>
            </div>

            <div style={{ textAlign: "center", margin: "20px 0 4px" }}>
                <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>Phiếu nhập kho</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                    Ngày{" "}
                    <input value={ngay} onChange={e => setNgay(e.target.value)} style={{ ...inputCls, width: 30, textAlign: "center" }} placeholder="...." />
                    {" "}tháng{" "}
                    <input value={thang} onChange={e => setThang(e.target.value)} style={{ ...inputCls, width: 30, textAlign: "center" }} placeholder="...." />
                    {" "}năm{" "}
                    <input value={nam} onChange={e => setNam(e.target.value)} style={{ ...inputCls, width: 55, textAlign: "center" }} placeholder="........" />
                </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 10 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                    <span>Số:</span>
                    <input value={so} onChange={e => setSo(e.target.value)} style={{ ...inputCls, width: 140 }} placeholder="................................" />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 160 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                        <span style={{ minWidth: 20 }}>Nợ</span>
                        <input value={no} onChange={e => setNo(e.target.value)} style={{ ...inputCls, width: 120 }} placeholder=".........................." />
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                        <span style={{ minWidth: 20 }}>Có</span>
                        <input value={co} onChange={e => setCo(e.target.value)} style={{ ...inputCls, width: 120 }} placeholder=".........................." />
                    </div>
                </div>
            </div>

            <div style={{ fontSize: 13, lineHeight: "2.2" }}>
                <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
                    <span style={{ whiteSpace: "nowrap" }}>- Họ và tên người giao:</span>
                    <input value={nguoiGiao} onChange={e => setNguoiGiao(e.target.value)} style={{ ...inputCls, flex: 1 }} placeholder="............................................." />
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "baseline", flexWrap: "wrap" }}>
                    <span>- Theo</span>
                    <input value={theoSo} onChange={e => setTheoSo(e.target.value)} style={{ ...inputCls, width: 60 }} placeholder="số ....." />
                    <span>ngày</span>
                    <input value={ngayTheo} onChange={e => setNgayTheo(e.target.value)} style={{ ...inputCls, width: 30 }} placeholder="...." />
                    <span>tháng</span>
                    <input value={thangTheo} onChange={e => setThangTheo(e.target.value)} style={{ ...inputCls, width: 30 }} placeholder="...." />
                    <span>năm</span>
                    <input value={namTheo} onChange={e => setNamTheo(e.target.value)} style={{ ...inputCls, width: 55 }} placeholder="......" />
                    <span>của</span>
                    <input value={cuaCo} onChange={e => setCuaCo(e.target.value)} style={{ ...inputCls, flex: 1, minWidth: 100 }} placeholder=".........................................." />
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
                    <span style={{ whiteSpace: "nowrap" }}>Nhập tại kho:</span>
                    <input value={nhapTaiKho} onChange={e => setNhapTaiKho(e.target.value)} style={{ ...inputCls, width: 140 }} placeholder="........................." />
                    <span style={{ whiteSpace: "nowrap" }}>địa điểm:</span>
                    <input value={diaDiem} onChange={e => setDiaDiem(e.target.value)} style={{ ...inputCls, flex: 1 }} placeholder=".........................................." />
                </div>
            </div>

            <div style={{ overflowX: "auto", marginTop: 12 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                        <tr>
                            {[
                                { label: "S\nT\nT", rowSpan: 2, width: 30 },
                                { label: "Tên, nhãn hiệu, quy cách, phẩm chất vật tư, dụng cụ sản phẩm, hàng hoá", rowSpan: 2, width: 180 },
                                { label: "Mã số", rowSpan: 2, width: 50 },
                                { label: "Đơn vị tính", rowSpan: 2, width: 50 },
                                { label: "Số lượng", colSpan: 3, width: undefined },
                                { label: "Đơn giá", rowSpan: 2, width: 70 },
                                { label: "Thành tiền", rowSpan: 2, width: 80 },
                                { label: "Hành động", rowSpan: 2, width: 60 },
                            ].map((h, i) =>
                                h.colSpan ? (
                                    <th key={i} colSpan={h.colSpan} style={thStyle}>{h.label}</th>
                                ) : (
                                    <th key={i} rowSpan={h.rowSpan} style={{ ...thStyle, width: h.width, whiteSpace: "pre-line" }}>{h.label}</th>
                                )
                            )}
                        </tr>
                        <tr>
                            <th style={{ ...thStyle, width: 60 }}>Theo chứng từ</th>
                            <th style={{ ...thStyle, width: 60 }}>Thực nhập</th>
                            <th style={{ ...thStyle, width: 60 }}>Tồn kho</th>
                        </tr>
                        <tr style={{ backgroundColor: "var(--color-background-secondary)", fontSize: 11, color: "var(--color-text-secondary)" }}>
                            {["A", "B", "C", "D", "1", "2", "3", "4", "5", ""].map((l, i) => (
                                <td key={i} style={{ ...thStyle, fontWeight: "normal" }}>{l}</td>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, idx) => (
                            <tr key={row.id} style={{ backgroundColor: idx % 2 === 0 ? "transparent" : "var(--color-background-secondary)" }}>
                                <td style={tdStyle}>
                                    <input value={row.stt} onChange={e => updateRow(row.id, "stt", e.target.value)} style={cellInputCls} placeholder={String(idx + 1)} />
                                </td>
                                <td style={{ ...tdStyle, textAlign: "left" }}>
                                    <input value={row.ten} onChange={e => updateRow(row.id, "ten", e.target.value)} style={{ ...cellInputCls, textAlign: "left" }} placeholder="Tên hàng hoá..." />
                                </td>
                                <td style={tdStyle}>
                                    <input value={row.maHieu} onChange={e => updateRow(row.id, "maHieu", e.target.value)} style={cellInputCls} />
                                </td>
                                <td style={tdStyle}>
                                    <input value={row.donVi} onChange={e => updateRow(row.id, "donVi", e.target.value)} style={cellInputCls} />
                                </td>
                                <td style={tdStyle}>
                                    <input type="number" value={row.soLuongTheoTinH} onChange={e => updateRow(row.id, "soLuongTheoTinH", e.target.value)} style={cellInputCls} />
                                </td>
                                <td style={tdStyle}>
                                    <input type="number" value={row.soLuongTheoChungTu} onChange={e => updateRow(row.id, "soLuongTheoChungTu", e.target.value)} style={cellInputCls} />
                                </td>
                                <td style={tdStyle}>
                                    <input type="number" value={row.soLuongThucNhap} onChange={e => updateRow(row.id, "soLuongThucNhap", e.target.value)} style={cellInputCls} />
                                </td>
                                <td style={tdStyle}>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={row.donGia === "" ? "" : Number(row.donGia).toLocaleString("vi-VN")}
                                        onChange={(e) =>
                                            updateRow(
                                                row.id,
                                                "donGia",
                                                normalizeCurrencyInput(e.target.value)
                                            )
                                        }
                                        style={cellInputCls}
                                    />
                                </td>
                                <td style={{ ...tdStyle, position: "relative" }}>
                                    <span style={{ fontSize: 12 }}>{row.thanhTien ? row.thanhTien.toLocaleString("vi-VN") : ""}</span>

                                </td>
                                <td style={{ ...tdStyle, width: 60, padding: 2 }}>
                                    {rows.length > 1 && (
                                        <button
                                            onClick={() => removeRow(row.id)}
                                            title="Xoá dòng"
                                            style={{
                                                background: "transparent",
                                                border: "none",
                                                cursor: "pointer",
                                                fontSize: 18,
                                                color: "#111",
                                                width: 32,
                                                height: 32,
                                                borderRadius: 6,
                                                lineHeight: 1,
                                                display: "inline-flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                transition: "opacity 0.2s",
                                                opacity: 0.9,
                                            }}
                                            onMouseOver={(e) => (e.currentTarget.style.opacity = "1")}
                                            onMouseOut={(e) => (e.currentTarget.style.opacity = "0.9")}
                                        >
                                            🗑
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        <tr style={{ fontWeight: 700, borderTop: "1.5px solid #555" }}>
                            <td colSpan={4} style={{ ...tdStyle, textAlign: "center" }}>Cộng</td>
                            <td style={tdStyle}></td>
                            <td style={tdStyle}></td>
                            <td style={tdStyle}></td>
                            <td style={tdStyle}></td>
                            <td style={{ ...tdStyle, fontWeight: 700 }}>{tongCong ? tongCong.toLocaleString("vi-VN") : ""}</td>
                            <td style={tdStyle}></td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <button
                onClick={addRow}
                style={{ marginTop: 8, fontSize: 12, padding: "4px 12px", cursor: "pointer", border: "1px dashed #999", background: "transparent", borderRadius: 4, color: "var(--color-text-secondary)" }}
            >
                + Thêm dòng
            </button>

            <div style={{ marginTop: 16, fontSize: 13, lineHeight: "2.4" }}>
                <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
                    <span style={{ whiteSpace: "nowrap" }}>- Tổng số tiền (viết bằng chữ):</span>
                    <input value={tongTienChu} onChange={e => setTongTienChu(e.target.value)} style={{ ...inputCls, flex: 1 }} placeholder="....................................................................................." />
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
                    <span style={{ whiteSpace: "nowrap" }}>- Số chứng từ gốc kèm:</span>
                    <input value={soChungTuGoc} onChange={e => setSoChungTuGoc(e.target.value)} style={{ ...inputCls, flex: 1 }} placeholder="....................................................................................." />
                </div>
            </div>

            {tongCong > 0 && (
                <div style={{ marginTop: 4, fontSize: 13, color: "var(--color-text-secondary)", fontStyle: "italic" }}>
                    (Tổng cộng tự tính: <strong style={{ color: "var(--color-text-primary)" }}>{formatVND(tongCong)}</strong>)
                </div>
            )}

            <div style={{ marginTop: 24, fontSize: 13 }}>
                <div style={{ textAlign: "right", marginBottom: 4, fontStyle: "italic" }}>
                    Ngày{" "}
                    <input value={ngay} onChange={e => setNgay(e.target.value)} style={{ ...inputCls, width: 30, textAlign: "center" }} placeholder="...." />
                    {" "}tháng{" "}
                    <input value={thang} onChange={e => setThang(e.target.value)} style={{ ...inputCls, width: 30, textAlign: "center" }} placeholder="...." />
                    {" "}năm{" "}
                    <input value={nam} onChange={e => setNam(e.target.value)} style={{ ...inputCls, width: 55, textAlign: "center" }} placeholder="......" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, textAlign: "center" }}>
                    {[
                        { title: "Người lập phiếu", sub: "(Ký, họ tên)", val: nguoiLap, set: setNguoiLap },
                        { title: "Người giao hàng", sub: "(Ký, họ tên)", val: nguoiGiaoHang, set: setNguoiGiaoHang },
                        { title: "Thủ kho", sub: "(Ký, họ tên)", val: thuKho, set: setThuKho },
                        { title: "Kế toán trưởng", sub: "(Hoặc bộ phận có nhu cầu nhập)\n(Ký, họ tên)", val: keToan, set: setKeToan },
                    ].map((s) => (
                        <div key={s.title}>
                            <div style={{ fontWeight: 700, marginBottom: 2 }}>{s.title}</div>
                            <div style={{ fontSize: 11, color: "var(--color-text-secondary)", whiteSpace: "pre-line", marginBottom: 40 }}>{s.sub}</div>
                            <input
                                value={s.val}
                                onChange={e => s.set(e.target.value)}
                                style={{ ...inputCls, textAlign: "center" }}
                                placeholder="........................."
                            />
                        </div>
                    ))}
                </div>
            </div>

            <div style={{ marginTop: 32, display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", alignItems: "center" }}>
                <button
                    onClick={() => window.print()}
                    style={{ padding: "8px 24px", fontSize: 13, cursor: "pointer", background: "red", borderRadius: 4, fontFamily: "inherit", minWidth: 120 }}
                >
                    In phiếu
                </button>

                <button
                    disabled={saving}
                    onClick={async () => {
                        setSaveErr("");
                        let payload;
                        try {
                            payload = buildCreateReceiptPayload({
                                code: so,
                                ngay,
                                thang,
                                nam,
                                note: tongTienChu.trim() || nguoiGiao.trim() || null,
                                supplier_id: defaultSupplierId,
                                warehouse_id: defaultWarehouseId,
                                created_by: defaultCreatedBy,
                                rows: rows.map((r) => ({
                                    maHieu: r.maHieu,
                                    soLuongThucNhap: r.soLuongThucNhap,
                                    donGia: r.donGia,
                                    productId: r.productId,
                                })),
                            });
                        } catch (e) {
                            setSaveErr(e instanceof Error ? e.message : "Lỗi dữ liệu phiếu");
                            return;
                        }
                        setSaving(true);
                        try {
                            const res = await createImportReceipt(payload);
                            toast.success(
                                `Đã lưu phiếu nhập kho. ID: ${String(
                                    (res.receipt as { id?: unknown }).id ?? ""
                                )}`
                            );
                        } catch (e) {
                            setSaveErr(e instanceof Error ? e.message : "Lỗi lưu phiếu");
                        } finally {
                            setSaving(false);
                        }
                    }}
                    style={{
                        padding: "8px 20px",
                        border: "1px solid #4CAF50",
                        background: saving ? "#9e9e9e" : "#4CAF50",
                        color: "white",
                        borderRadius: 4,
                        cursor: saving ? "not-allowed" : "pointer",
                        minWidth: 120,
                    }}
                >
                    {saving ? "Đang lưu…" : "Lưu"}
                </button>
                {saveErr && (
                    <div style={{ color: "#b91c1c", fontSize: 12, width: "100%", textAlign: "center" }}>{saveErr}</div>
                )}

                <button
                    onClick={() => navigate("/import")}
                    style={{
                        padding: "8px 20px",
                        border: "1px solid #2196F3",
                        background: "#2196F3",
                        color: "white",
                        borderRadius: 4,
                        cursor: "pointer",
                        minWidth: 120,
                    }}
                >
                    Import file
                </button>
            </div>
            <style>{`
        @media print {
          button { display: none !important; }
          body { font-size: 12px; }
        }
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; }
        input[type=number] { -moz-appearance: textfield; }
        input::placeholder { color: #bbb; }
        .sr-only { position: absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); border:0; }
      `}</style>
        </div>
    );
}

const thStyle: React.CSSProperties = {
    border: "1px solid #888",
    padding: "4px 3px",
    textAlign: "center",
    verticalAlign: "middle",
    fontSize: 12,
    fontWeight: 600,
    lineHeight: 1.4,
};

const tdStyle: React.CSSProperties = {
    border: "1px solid #bbb",
    padding: "3px 2px",
    textAlign: "center",
    verticalAlign: "middle",
    fontSize: 12,
};