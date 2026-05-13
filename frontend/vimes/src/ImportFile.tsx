import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { uploadImportReceiptFile, type UploadResponse } from "./api/importReceipts";
import { parsePdfByOcr } from "./utils/pdfOcrImport";

const IUpload = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
);

const IFile = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#bbb" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
    </svg>
);

const ICheck = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
    </svg>
);

const IClose = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
);



type Status = "idle" | "loading" | "done" | "error";

export default function ImportPhieu() {
    const navigate = useNavigate();
    const [file, setFile] = useState<File | null>(null);
    const [drag, setDrag] = useState(false);
    const [status, setStatus] = useState<Status>("idle");
    const [errorMsg, setErrorMsg] = useState("");
    const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);

    const ACCEPTED = [".xlsx", ".xls", ".csv", ".pdf"];
    const MAX_MB = 10;

    const validate = (f: File): string => {
        const ext = "." + f.name.split(".").pop()?.toLowerCase();
        if (!ACCEPTED.includes(ext)) return `Định dạng không hỗ trợ. Chỉ chấp nhận: ${ACCEPTED.join(", ")}`;
        if (f.size > MAX_MB * 1024 * 1024) return `File quá lớn. Tối đa ${MAX_MB}MB`;
        return "";
    };

    const pickFile = (f: File) => {
        const err = validate(f);
        if (err) { setErrorMsg(err); setFile(null); setStatus("error"); return; }
        setFile(f);
        setStatus("idle");
        setErrorMsg("");
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f) pickFile(f);
    };

    const handleImport = async () => {
        if (!file) return;
        setStatus("loading");
        setErrorMsg("");
        setUploadResult(null);
        try {
            const data = await uploadImportReceiptFile(file);
            setUploadResult(data);
            setStatus("done");
        } catch (e) {
            const msg = e instanceof Error ? e.message : "Lỗi không xác định";
            const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
            const shouldOcrFallback =
                ext === "pdf" &&
                /PDF không có text|PDF_OCR_NO_ITEMS|PDF_UNSUPPORTED_LAYOUT/i.test(msg);
            if (shouldOcrFallback) {
                try {
                    const ocrData = await parsePdfByOcr(file);
                    setUploadResult(ocrData);
                    setStatus("done");
                    return;
                } catch (ocrErr) {
                    const ocrMsg = ocrErr instanceof Error ? ocrErr.message : "OCR thất bại";
                    setErrorMsg(
                        /PDF_OCR_NO_ITEMS/i.test(ocrMsg)
                            ? "OCR chưa nhận diện được các dòng sản phẩm trong PDF. Hãy thử PDF rõ nét hơn hoặc dùng Excel/CSV."
                            : `Không đọc được PDF scan. ${ocrMsg}`
                    );
                    setStatus("error");
                    return;
                }
            }
            setErrorMsg(msg);
            setStatus("error");
        }
    };

    const reset = () => {
        setFile(null);
        setStatus("idle");
        setErrorMsg("");
        setUploadResult(null);
    };

    const goToPhieuWithData = () => {
        if (!uploadResult?.items?.length) return;
        navigate("/", { state: { uploadResult } });
    };

    const fmtSize = (bytes: number) => {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / 1024 / 1024).toFixed(1) + " MB";
    };

    const extColor: Record<string, string> = { xlsx: "#1d6f42", xls: "#1d6f42", csv: "#0e7490", pdf: "#b91c1c" };
    const ext = file?.name.split(".").pop()?.toLowerCase() ?? "";

    return (
        <div style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",

            fontFamily: "'Segoe UI', system-ui, sans-serif",
            padding: 16,
        }}>
            <div style={{
                background: "#fff",
                borderRadius: 12,
                boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
                width: "100%",
                maxWidth: 480,
                overflow: "hidden",
            }}>

                <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid #f0f0f0" }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: "#111", marginBottom: 2 }}>Import phiếu nhập kho</div>
                    <div style={{ fontSize: 13, color: "#888" }}>Tải lên file Excel/CSV/PDF theo mẫu chuẩn</div>
                </div>

                <div style={{ padding: "20px 24px 24px" }}>

                    {status !== "done" && (
                        <div
                            onDragOver={e => { e.preventDefault(); setDrag(true); }}
                            onDragLeave={() => setDrag(false)}
                            onDrop={handleDrop}
                            onClick={() => document.getElementById("__file_inp")?.click()}
                            style={{
                                border: `2px dashed ${drag ? "#6366f1" : file ? "#a5b4fc" : "#d1d5db"}`,
                                borderRadius: 10,
                                padding: "32px 20px",
                                textAlign: "center",
                                cursor: "pointer",
                                background: drag ? "#eef2ff" : file ? "#f5f3ff" : "#fafafa",
                                transition: "all 0.15s",
                                marginBottom: 14,
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><IFile /></div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
                                {file ? "Nhấn để đổi file" : "Kéo thả hoặc nhấn để chọn file"}
                            </div>
                            <div style={{ fontSize: 12, color: "#9ca3af" }}>
                                Hỗ trợ: <strong>.xlsx</strong>, <strong>.xls</strong>, <strong>.csv</strong>, <strong>.pdf</strong> — tối đa {MAX_MB}MB
                            </div>
                            <input
                                id="__file_inp"
                                type="file"
                                accept=".xlsx,.xls,.csv,.pdf"
                                style={{ display: "none" }}
                                onChange={e => { const f = e.target.files?.[0]; if (f) pickFile(f); e.target.value = ""; }}
                            />
                        </div>
                    )}

                    {file && status !== "done" && (
                        <div style={{
                            display: "flex", alignItems: "center", gap: 12,
                            border: "1px solid #e5e7eb", borderRadius: 8,
                            padding: "10px 14px", marginBottom: 14, background: "#fafafa",
                        }}>
                            <div style={{
                                background: extColor[ext] ?? "#64748b",
                                color: "#fff", borderRadius: 6,
                                padding: "4px 8px", fontSize: 11, fontWeight: 800,
                                letterSpacing: 0.5, textTransform: "uppercase",
                                minWidth: 36, textAlign: "center",
                            }}>
                                {ext}
                            </div>
                            <div style={{ flex: 1, overflow: "hidden" }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</div>
                                <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{fmtSize(file.size)}</div>
                            </div>
                            <button onClick={e => { e.stopPropagation(); reset(); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", display: "flex" }}>
                                <IClose />
                            </button>
                        </div>
                    )}

                    {status === "error" && errorMsg && (
                        <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#dc2626", marginBottom: 14 }}>
                            ⚠️ {errorMsg}
                        </div>
                    )}

                    {status === "done" && uploadResult && (
                        <div style={{ padding: "8px 0 0" }}>
                            <div style={{ textAlign: "center", marginBottom: 14 }}>
                                <div style={{
                                    width: 56, height: 56, borderRadius: "50%",
                                    background: "#22c55e", display: "flex",
                                    alignItems: "center", justifyContent: "center",
                                    margin: "0 auto 12px",
                                }}>
                                    <ICheck />
                                </div>
                                <div style={{ fontSize: 16, fontWeight: 700, color: "#111", marginBottom: 4 }}>Đã đọc file</div>
                                <div style={{ fontSize: 13, color: "#6b7280" }}>
                                    <strong>{file?.name}</strong>
                                </div>
                            </div>
                            <div style={{ fontSize: 12, color: "#374151", marginBottom: 10, lineHeight: 1.5 }}>
                                <div>Dòng hợp lệ: <strong>{uploadResult.items.length}</strong></div>
                                {uploadResult.parseErrors.length > 0 && (
                                    <div style={{ marginTop: 8 }}>
                                        <div style={{ fontWeight: 600, color: "#b45309" }}>Lỗi theo dòng ({uploadResult.parseErrors.length})</div>
                                        <ul style={{ margin: "4px 0 0 16px", padding: 0, maxHeight: 120, overflow: "auto" }}>
                                            {uploadResult.parseErrors.slice(0, 30).map((pe, i) => (
                                                <li key={i}>Dòng {pe.row}: {pe.message}</li>
                                            ))}
                                            {uploadResult.parseErrors.length > 30 && <li>…</li>}
                                        </ul>
                                    </div>
                                )}
                                {uploadResult.unknownProductCodes.length > 0 && (
                                    <div style={{ marginTop: 8, color: "#b91c1c" }}>
                                        <div style={{ fontWeight: 600 }}>Mã SP chưa có trong DB</div>
                                        <div style={{ wordBreak: "break-all" }}>{uploadResult.unknownProductCodes.join(", ")}</div>
                                    </div>
                                )}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {uploadResult.items.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={goToPhieuWithData}
                                        style={{
                                            padding: "10px 16px", fontSize: 13, cursor: "pointer",
                                            border: "none", background: "#4f46e5", color: "#fff",
                                            borderRadius: 8, fontWeight: 600,
                                        }}
                                    >
                                        Đưa dữ liệu vào phiếu nhập kho
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={reset}
                                    style={{
                                        padding: "8px 20px", fontSize: 13, cursor: "pointer",
                                        border: "1px solid #d1d5db", background: "#fff",
                                        borderRadius: 6, color: "#374151", fontWeight: 500,
                                    }}
                                >
                                    Import file khác
                                </button>
                            </div>
                        </div>
                    )}

                    {status !== "done" && (
                        <button
                            onClick={handleImport}
                            disabled={!file || status === "loading"}
                            style={{
                                width: "100%",
                                display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
                                padding: "10px 0", fontSize: 14, fontWeight: 700,
                                cursor: file && status !== "loading" ? "pointer" : "not-allowed",
                                border: "none", borderRadius: 8,
                                background: !file ? "#e5e7eb" : status === "loading" ? "#818cf8" : "#4f46e5",
                                color: !file ? "#9ca3af" : "#fff",
                                transition: "background 0.2s",
                                letterSpacing: 0.3,
                            }}
                        >
                            {status === "loading" ? (
                                <><span style={{ display: "inline-block", animation: "spin 0.8s linear infinite" }}>⟳</span> Đang xử lý...</>
                            ) : (
                                <><IUpload /> Import dữ liệu</>
                            )}
                        </button>
                    )}


                </div>
            </div>

            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}