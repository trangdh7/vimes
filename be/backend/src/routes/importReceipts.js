import { Router } from "express";
import multer from "multer";
import pool from "../config/db.js";
import { parseImportFileBuffer } from "../utils/parseImportUpload.js";
import { parseImportReceiptPdfBuffer } from "../utils/parseImportReceiptPdf.js";

const router = Router();

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
  fileFilter: (_req, file, cb) => {
    const name = (file.originalname || "").toLowerCase();
    const ok = /\.(xlsx|xls|csv|pdf)$/.test(name);
    if (!ok) return cb(new Error("INVALID_FILE_FORMAT"), false);
    cb(null, true);
  },
});

function multerErrorHandler(err, _req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File vượt quá 10MB" });
    }
    return res.status(400).json({ error: err.message || "Lỗi upload file" });
  }
  if (err) {
    if (err.message === "INVALID_FILE_FORMAT") {
      return res.status(400).json({
        error: "Chỉ chấp nhận file .xlsx, .xls, .csv hoặc .pdf",
      });
    }
    return res.status(400).json({ error: err.message || "Lỗi upload file" });
  }
  next();
}

async function assertFkExists(client, table, id) {
  const r = await client.query(`SELECT 1 FROM ${table} WHERE id = $1`, [id]);
  return r.rowCount > 0;
}

async function ensureSupplierExists(client, supplier_id) {
  const ok = await assertFkExists(client, "suppliers", supplier_id);
  if (ok) return;
  await client.query(
    `INSERT INTO suppliers (id, name, phone, address)
     VALUES ($1, $2, NULL, NULL)`,
    [supplier_id, `Supplier ${supplier_id}`]
  );
}

async function ensureWarehouseExists(client, warehouse_id) {
  const ok = await assertFkExists(client, "warehouses", warehouse_id);
  if (ok) return;
  await client.query(
    `INSERT INTO warehouses (id, name, location)
     VALUES ($1, $2, NULL)`,
    [warehouse_id, `Warehouse ${warehouse_id}`]
  );
}

async function ensureUserExists(client, created_by) {
  const ok = await assertFkExists(client, "users", created_by);
  if (ok) return;
  await client.query(
    `INSERT INTO users (id, username, password_hash, full_name, role)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      created_by,
      `user_${created_by}`,
      `test_${created_by}`,
      `User ${created_by}`,
      "STAFF",
    ]
  );
}

async function ensureProductExistsByCode(client, product_code) {
  const normalized = String(product_code ?? "").trim();
  if (!normalized) return null;

  const pr = await client.query(
    `INSERT INTO products (code, name, unit, category)
     VALUES ($1, $1, NULL, NULL)
     ON CONFLICT (code)
     DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [normalized]
  );

  return pr.rows[0]?.id ?? null;
}

/**
 * POST /import-receipts
 * Body: { code, import_date, supplier_id, warehouse_id, created_by, note?, items: [{ product_id | product_code, batch_number?, expiry_date?, quantity, unit_price }] }
 */
router.post("/", async (req, res) => {
  const {
    code,
    import_date,
    supplier_id,
    warehouse_id,
    created_by,
    note,
    items,
  } = req.body ?? {};

  if (!code || !import_date || !supplier_id || !warehouse_id || !created_by) {
    return res.status(400).json({
      error: "Thiếu trường bắt buộc: code, import_date, supplier_id, warehouse_id, created_by",
    });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Danh sách items không được rỗng" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await ensureSupplierExists(client, supplier_id);
    await ensureWarehouseExists(client, warehouse_id);
    await ensureUserExists(client, created_by);

    const resolvedItems = [];
    const codesToLookup = new Set();

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const qty = Number(it.quantity);
      const price = Number(it.unit_price);
      if (!Number.isInteger(qty) || qty <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `items[${i}]: quantity phải là số nguyên dương`,
        });
      }
      if (!Number.isFinite(price) || price < 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `items[${i}]: unit_price phải >= 0`,
        });
      }
      let productId =
        it.product_id != null && it.product_id !== ""
          ? Number(it.product_id)
          : null;
      if (productId != null && (!Number.isInteger(productId) || productId <= 0)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `items[${i}]: product_id không hợp lệ`,
        });
      }
      const pcode = it.product_code != null ? String(it.product_code).trim() : "";
      if (!productId && pcode) codesToLookup.add(pcode);
      resolvedItems.push({
        productId,
        product_code: pcode || null,
        batch_number: it.batch_number ? String(it.batch_number).trim() : null,
        expiry_date: it.expiry_date ? String(it.expiry_date).trim() : null,
        quantity: qty,
        unit_price: price,
        _index: i,
      });
    }

    if (codesToLookup.size) {
      const codes = [...codesToLookup];
      const pr = await client.query(
        `SELECT id, code FROM products WHERE code = ANY($1::text[])`,
        [codes]
      );
      const byCode = new Map(pr.rows.map((row) => [row.code, row.id]));
      for (const ri of resolvedItems) {
        if (!ri.productId && ri.product_code) {
          ri.productId = byCode.get(ri.product_code) ?? null;
        }
      }
    }

    for (const ri of resolvedItems) {
      if (!ri.productId) {
        if (ri.product_code) {
          ri.productId = await ensureProductExistsByCode(
            client,
            ri.product_code
          );
        }
      }

      if (!ri.productId) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `Không tìm thấy sản phẩm (items[${ri._index}]): ${
            ri.product_code || "thiếu product_id / product_code"
          }`,
        });
      }

      const ok = await assertFkExists(client, "products", ri.productId);
      if (!ok) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `product_id không tồn tại (items[${ri._index}])`,
        });
      }
    }

    let total = 0;
    for (const ri of resolvedItems) {
      total += ri.quantity * ri.unit_price;
    }

    const insReceipt = await client.query(
      `INSERT INTO import_receipts (code, import_date, supplier_id, warehouse_id, created_by, total_amount, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, code, import_date, supplier_id, warehouse_id, created_by, total_amount, note`,
      [
        String(code).trim(),
        import_date,
        supplier_id,
        warehouse_id,
        created_by,
        total.toFixed(2),
        note != null ? String(note) : null,
      ]
    );

    const receiptId = insReceipt.rows[0].id;

    const upsertInventorySql = `
      INSERT INTO inventory (warehouse_id, product_id, batch_number, expiry_date, quantity)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (warehouse_id, product_id, batch_number, expiry_date)
      DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity
    `;

    const insertedItems = [];

    for (const ri of resolvedItems) {
      const batch = ri.batch_number || null;
      let exp = ri.expiry_date || null;
      if (exp === "") exp = null;

      const insItem = await client.query(
        `INSERT INTO import_receipt_items (receipt_id, product_id, batch_number, expiry_date, quantity, unit_price)
         VALUES ($1, $2, $3, $4::date, $5, $6)
         RETURNING id, receipt_id, product_id, batch_number, expiry_date, quantity, unit_price, total_price`,
        [receiptId, ri.productId, batch, exp, ri.quantity, ri.unit_price]
      );

      await client.query(upsertInventorySql, [
        warehouse_id,
        ri.productId,
        batch,
        exp,
        ri.quantity,
      ]);

      insertedItems.push(insItem.rows[0]);
    }

    await client.query("COMMIT");
    return res.status(201).json({
      receipt: insReceipt.rows[0],
      items: insertedItems,
    });
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    if (e.code === "23505") {
      return res.status(409).json({ error: "Mã phiếu (code) đã tồn tại" });
    }
    if (e.code === "23503") {
      return res.status(400).json({ error: "Dữ liệu tham chiếu không hợp lệ", detail: e.detail });
    }
    console.error(e);
    return res.status(500).json({ error: "Lỗi server khi lưu phiếu nhập kho" });
  } finally {
    client.release();
  }
});

/**
 * POST /import-receipts/upload
 * multipart field name: file
 * Trả về dòng đọc được + lỗi từng dòng; map mã SP với DB nếu có.
 */
router.post(
  "/upload",
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) return multerErrorHandler(err, req, res, next);
      next();
    });
  },
  async (req, res) => {
    if (!req.file?.buffer) {
      return res.status(400).json({ error: "Thiếu file (field: file)" });
    }

    let parsed;
    try {
      const ext = (req.file.originalname?.split(".").pop() || "").toLowerCase();
      if (ext === "pdf") {
        parsed = await parseImportReceiptPdfBuffer(req.file.buffer);
      } else {
        parsed = parseImportFileBuffer(req.file.buffer, req.file.originalname);
      }
    } catch (e) {
      const map = {
        UNSUPPORTED_FORMAT: "Chỉ hỗ trợ .xlsx, .xls, .csv, .pdf",
        EMPTY_FILE: "File không có dữ liệu",
        MISSING_COLUMNS: "File thiếu cột bắt buộc (mã sản phẩm, số lượng, đơn giá)",
        PDF_NO_TEXT:
          "PDF không có text để đọc (có thể là file scan/ảnh). Hãy dùng Excel/CSV hoặc PDF text.",
        PDF_UNSUPPORTED_LAYOUT:
          "Không nhận diện được bảng hàng trong PDF theo mẫu hiện tại.",
      };
      const msg = map[e.message] || e.message || "Không đọc được file";
      return res.status(400).json({ error: msg });
    }

    const { rows, parseErrors } = parsed;
    const codes = [...new Set(rows.map((r) => r.product_code))];

    let productsByCode = new Map();
    if (codes.length) {
      try {
        const pr = await pool.query(
          `SELECT id, code, name, unit FROM products WHERE code = ANY($1::text[])`,
          [codes]
        );
        productsByCode = new Map(pr.rows.map((p) => [p.code, p]));
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Lỗi tra cứu sản phẩm" });
      }
    }

    const items = rows.map((r) => {
      const p = productsByCode.get(r.product_code);
      return {
        product_code: r.product_code,
        product_id: p?.id ?? null,
        product_name: p?.name ?? r.product_name ?? null,
        unit: p?.unit ?? null,
        quantity: r.quantity,
        unit_price: r.unit_price,
        batch_number: r.batch_number,
        expiry_date: r.expiry_date,
        row: r._rowNumber,
        matched: Boolean(p),
      };
    });

    const unknownCodes = items.filter((i) => !i.matched).map((i) => i.product_code);

    return res.json({
      items,
      parseErrors,
      unknownProductCodes: [...new Set(unknownCodes)],
    });
  }
);

export default router;
