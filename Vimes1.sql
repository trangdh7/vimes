
-- =========================================
-- USERS
-- =========================================
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL
        CHECK (role IN ('ADMIN', 'PHARMACIST', 'STAFF')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- WAREHOUSES
-- =========================================
CREATE TABLE warehouses (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    location TEXT
);

-- =========================================
-- SUPPLIERS
-- =========================================
CREATE TABLE suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    address TEXT
);

-- =========================================
-- PRODUCTS
-- =========================================
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    unit VARCHAR(50),
    category VARCHAR(100)
);

-- =========================================
-- IMPORT RECEIPTS
-- =========================================
CREATE TABLE import_receipts (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL,
    import_date DATE NOT NULL,
    supplier_id INT NOT NULL,
    warehouse_id INT NOT NULL,
    created_by INT NOT NULL,
    total_amount NUMERIC(15,2) DEFAULT 0,
    note TEXT,

    CONSTRAINT fk_supplier
        FOREIGN KEY (supplier_id)
        REFERENCES suppliers(id),

    CONSTRAINT fk_warehouse
        FOREIGN KEY (warehouse_id)
        REFERENCES warehouses(id),

    CONSTRAINT fk_user
        FOREIGN KEY (created_by)
        REFERENCES users(id)
);

-- =========================================
-- IMPORT RECEIPT ITEMS
-- =========================================
CREATE TABLE import_receipt_items (
    id SERIAL PRIMARY KEY,
    receipt_id INT NOT NULL,
    product_id INT NOT NULL,
    batch_number VARCHAR(100),
    expiry_date DATE,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(15,2) NOT NULL CHECK (unit_price >= 0),
    total_price NUMERIC(15,2) GENERATED ALWAYS AS 
        (quantity * unit_price) STORED,

    CONSTRAINT fk_receipt
        FOREIGN KEY (receipt_id)
        REFERENCES import_receipts(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_product
        FOREIGN KEY (product_id)
        REFERENCES products(id)
);

-- =========================================
-- INVENTORY
-- =========================================
CREATE TABLE inventory (
    id SERIAL PRIMARY KEY,
    warehouse_id INT NOT NULL,
    product_id INT NOT NULL,
    batch_number VARCHAR(100),
    expiry_date DATE,
    quantity INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),

    CONSTRAINT fk_inventory_warehouse
        FOREIGN KEY (warehouse_id)
        REFERENCES warehouses(id),

    CONSTRAINT fk_inventory_product
        FOREIGN KEY (product_id)
        REFERENCES products(id),

    CONSTRAINT uq_inventory UNIQUE (
        warehouse_id,
        product_id,
        batch_number,
        expiry_date
    )
);

-- =========================================
-- INDEXES (optional but recommended)
-- =========================================
CREATE INDEX idx_products_code ON products(code);
CREATE INDEX idx_inventory_product ON inventory(product_id);
CREATE INDEX idx_import_receipts_date ON import_receipts(import_date);



-- 1) USERS (created_by)
INSERT INTO users (id, username, password_hash, full_name, role)
VALUES (1, 'admin', 'dummy_hash', 'Admin', 'ADMIN')
ON CONFLICT (id) DO NOTHING;

-- 2) WAREHOUSES (warehouse_id)
INSERT INTO warehouses (id, name, location)
VALUES (1, 'Default warehouse', 'N/A')
ON CONFLICT (id) DO NOTHING;

-- 3) SUPPLIERS (supplier_id)
INSERT INTO suppliers (id, name, phone, address)
VALUES (1, 'Default supplier', NULL, 'N/A')
ON CONFLICT (id) DO NOTHING;