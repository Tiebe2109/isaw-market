const express = require('express');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const cron   = require('node-cron');   // npm install node-cron
const notify = require('./notification'); // notification.js (in same folder)
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
// FIX: Use environment variable, fallback to hardcoded only in dev
const SECRET = process.env.JWT_SECRET || 'ETHIO_MARKET_2026';

app.use(express.json());
app.use(cors());
app.use(express.static('public'));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

const uploadDir = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'ecommerce',
    waitForConnections: true,
    connectionLimit: 10
});

db.getConnection()
    .then(connection => {
        console.log("✅ Database Connected Successfully");
        connection.release();
    })
    .catch(err => {
        console.error("❌ DATABASE CONNECTION FAILED!");
        console.error("Code:", err.code);
        console.error("Message:", err.message);
    });

const upload = multer({ storage: multer.memoryStorage() });

// ================= MIDDLEWARE =================

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token provided" });
    jwt.verify(token, SECRET, (err, decoded) => {
        if (err) return res.status(403).json({ error: "Invalid or expired token" });
        req.user = decoded;
        next();
    });
};

const isAdmin = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ error: "Access Denied: Admin privileges required." });
    }
};

// ================= AUTH ROUTES =================

const validatePhone = (phone) => /^(09|07)\d{8}$/.test(phone);

app.post('/api/auth/register', async (req, res) => {
    const { name, phone } = req.body;
    if (!name || !phone) return res.status(400).json({ error: "Name and phone are required." });
    if (!validatePhone(phone)) {
        return res.status(400).json({ error: "Phone must be 10 digits starting with 09 or 07" });
    }
    try {
        const otp = Math.floor(100000 + Math.random() * 900000);
        const expiry = new Date(Date.now() + 5 * 60000);
        await db.query(
            `INSERT INTO users (User_name, phone_number, otp_code, otp_expiry) 
             VALUES (?, ?, ?, ?) 
             ON DUPLICATE KEY UPDATE otp_code = VALUES(otp_code), otp_expiry = VALUES(otp_expiry)`,
            [name, phone, otp, expiry]
        );
        // In production: send OTP via SMS. For dev, return it.
        res.json({ success: true, otp }); // Remove 'otp' from response in production!
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/auth/send-otp', async (req, res) => {
    const { name, phone } = req.body;
    if (!name || !phone) return res.status(400).json({ error: "Name and phone are required." });
    try {
        const [rows] = await db.query(
            "SELECT id, role FROM users WHERE User_name = ? AND phone_number = ?",
            [name, phone]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: "Credentials do not match our records." });
        }
        const user = rows[0];

        // Agents use the OTP admin generated — do not regenerate or expose it
        if (user.role === 'agent') {
            return res.json({ success: true, is_agent: true });
        }

        // For customers and admin — generate fresh OTP and return it
        const otp = Math.floor(100000 + Math.random() * 900000);
        const expiry = new Date(Date.now() + 5 * 60000);
        await db.query(
            "UPDATE users SET otp_code = ?, otp_expiry = ? WHERE phone_number = ?",
            [otp, expiry, phone]
        );
        res.json({ success: true, otp });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/auth/verify', async (req, res) => {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: "Phone and OTP are required." });

    try {
        // 1. Agents bypass OTP expiry — their code is permanent until admin resets it
        const [rows] = await db.query(
            `SELECT id, User_name, role, status, suspended_until, suspend_reason
             FROM users
             WHERE phone_number = ? AND otp_code = ?
               AND (role = 'agent' OR otp_expiry > NOW())`,
            [phone, otp]
        );

        if (rows.length === 0) return res.status(401).json({ error: "Invalid or Expired OTP" });

        const user = rows[0];

        // 2. CHECK FOR PERMANENT BAN (inactive)
        if (user.status === 'inactive') {
            return res.status(403).json({ 
                error: "Your account has been permanently banned.",
                reason: user.suspended_reason 
            });
        }

        // 3. CHECK FOR TEMPORARY SUSPENSION
        if (user.status === 'suspended' && user.suspended_until) {
            const now = new Date();
            const suspendedUntil = new Date(user.suspended_until);

            if (now < suspendedUntil) {
                // User is still in the suspension period
                return res.status(403).json({ 
                    error: `Your account is suspended until ${suspendedUntil.toLocaleDateString()}`,
                    reason: user.suspended_reason 
                });
            } else {
                // Suspension period has passed, automatically set back to active
                await db.query("UPDATE users SET status = 'active', suspended_until = NULL WHERE id = ?", [user.id]);
            }
        }

        // 4. Generate token — agents keep their OTP so they can log in again with same code
        if (user.role !== 'agent') {
            await db.query("UPDATE users SET otp_code = NULL, otp_expiry = NULL WHERE id = ?", [user.id]);
        }
        
        const token = jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '7d' });
        
        res.json({
            success: true,
            token,
            user: { id: user.id, name: user.User_name, role: user.role }
        });

    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// ================= PRODUCT ROUTES =================

// GET all active products (storefront)
app.get('/api/products', async (req, res) => {
    try {
        const [products] = await db.query(`
            SELECT p.*, u.role AS seller_role 
            FROM products p 
            JOIN users u ON p.seller_id = u.id 
            WHERE p.is_active = 1 
            ORDER BY p.id DESC
        `);
        if (products.length > 0) {
            const productIds = products.map(p => p.id);
            const [images] = await db.query(
                "SELECT product_id, image_path FROM product_images WHERE product_id IN (?)",
                [productIds]
            );
            let discounts = [];
            try {
                // FIX: Consistent table name 'product_bulk_discounts'
                const [discountRows] = await db.query(
                    "SELECT product_id, min_qty, max_qty, discount_percent FROM product_bulk_discounts WHERE product_id IN (?)",
                    [productIds]
                );
                discounts = discountRows;
            } catch (tableErr) {
                console.warn("Discounts table issue:", tableErr.message);
            }
            products.forEach(p => {
                p.gallery_images = images.filter(img => img.product_id === p.id).map(img => img.image_path);
                p.discounts = discounts.filter(d => d.product_id === p.id);
            });
        }
        res.json(products);
    } catch (err) {
        console.error("Storefront Fetch Error:", err);
        res.status(500).json({ error: "Database error: " + err.message });
    }
});

// GET seller's own products
app.get('/api/products/seller/:sellerId', authenticateToken, async (req, res) => {
    try {
        // FIX: Parse both to int for reliable comparison
        if (parseInt(req.params.sellerId) !== parseInt(req.user.id)) {
            return res.status(403).json({ error: "Unauthorized access." });
        }
        const [products] = await db.query(
            "SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC",
            [req.params.sellerId]
        );
        if (products.length > 0) {
            const productIds = products.map(p => p.id);
            const [images] = await db.query(
                "SELECT product_id, image_path FROM product_images WHERE product_id IN (?)",
                [productIds]
            );
            // FIX: Consistent table name 'product_bulk_discounts'
            const [discounts] = await db.query(
                "SELECT product_id, min_qty, max_qty, discount_percent FROM product_bulk_discounts WHERE product_id IN (?)",
                [productIds]
            );
            products.forEach(p => {
                p.gallery_images = images.filter(img => img.product_id === p.id).map(img => img.image_path);
                p.discounts = discounts.filter(d => d.product_id === p.id);
                // FIX: Was 'p.conditio = p.condition' (typo) — not needed, condition is already on p
            });
        }
        res.json({ success: true, products });
    } catch (err) {
        console.error("Fetch Products Error:", err);
        res.status(500).json({ error: "Database error: " + err.message });
    }
});

// POST upload new product
app.post('/api/products/upload', authenticateToken, upload.array('images', 5), async (req, res) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const {
            name_en, name_am, description_en, description_am,
            base_price, stock_qty, condition, category, is_active,
            bulk_discounts, delivery_type, custom_delivery_fee
        } = req.body;

        if (!name_en || !base_price || !stock_qty || !category) {
            return res.status(400).json({ error: "Missing required fields." });
        }

        const seller_id   = req.user.id;
        const activeStatus = (is_active === '1' || is_active === 1) ? 1 : 0;
        const safeDeliveryType = ['platform','free','custom','cod_only'].includes(delivery_type) ? delivery_type : 'platform';

        // Process Images
        const imagePaths = [];
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                const filename = `prod_${Date.now()}_${Math.round(Math.random() * 1E9)}.webp`;
                const filepath = path.join(__dirname, 'public/uploads', filename);
                await sharp(file.buffer).resize(800, 800, { fit: 'inside' }).webp({ quality: 80 }).toFile(filepath);
                imagePaths.push(`/uploads/${filename}`);
            }
        }
        const mainImageStr = imagePaths.length > 0 ? imagePaths[0] : null;

        // FIX: Values array was misaligned — activeStatus and mainImageStr were listed as column
        // names in the query. Now correctly passed in the VALUES array.
        const [productResult] = await connection.query(
            `INSERT INTO products (
                name_en, name_am, description_en, description_am,
                base_price, stock_qty, \`condition\`, category,
                is_active, seller_id, main_image,
                delivery_type, custom_delivery_fee
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                name_en, name_am, description_en, description_am,
                base_price, stock_qty, condition, category,
                activeStatus, seller_id, mainImageStr,
                safeDeliveryType,
                safeDeliveryType === 'custom' ? (custom_delivery_fee || null) : null
            ]
        );
        const productId = productResult.insertId;

        // Insert product images
        if (imagePaths.length > 0) {
            const imageValues = imagePaths.map((imgPath, index) => [productId, imgPath, index]);
            await connection.query(
                `INSERT INTO product_images (product_id, image_path, sort_order) VALUES ?`,
                [imageValues]
            );
        }

        // Insert bulk discounts
        if (bulk_discounts) {
            const discounts = typeof bulk_discounts === 'string' ? JSON.parse(bulk_discounts) : bulk_discounts;
            if (Array.isArray(discounts) && discounts.length > 0) {
                const discountValues = discounts.map(d => [
                    productId, d.min_qty, d.max_qty || null, d.discount_percent
                ]);
                // FIX: Consistent table name 'product_bulk_discounts'
                await connection.query(
                    `INSERT INTO product_bulk_discounts (product_id, min_qty, max_qty, discount_percent) VALUES ?`,
                    [discountValues]
                );
            }
        }

        await connection.commit();
        res.json({ success: true, productId });
    } catch (err) {
        await connection.rollback();
        console.error("Upload Error:", err);
        res.status(500).json({ error: err.message });
    } finally {
        connection.release();
    }
});

// PUT edit product
app.put('/api/products/:id', authenticateToken, async (req, res) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const {
            name_en, name_am, description_en, description_am,
            base_price, stock_qty, condition, category, is_active,
            bulk_discounts, delivery_type, custom_delivery_fee
        } = req.body;

        const [product] = await connection.query(
            "SELECT seller_id FROM products WHERE id = ?",
            [req.params.id]
        );
        if (product.length === 0) return res.status(404).json({ error: "Product not found" });
        if (parseInt(product[0].seller_id) !== parseInt(req.user.id)) {
            return res.status(403).json({ error: "Unauthorized" });
        }

        const activeStatus = (is_active === '1' || is_active === 1 || is_active === 'on') ? 1 : 0;
        const safeDeliveryType = ['platform','free','custom','cod_only'].includes(delivery_type) ? delivery_type : 'platform';

        await connection.query(
            `UPDATE products SET 
                name_en = ?, name_am = ?, description_en = ?, description_am = ?,
                base_price = ?, stock_qty = ?, \`condition\` = ?, category = ?,
                is_active = ?, delivery_type = ?, custom_delivery_fee = ?
             WHERE id = ?`,
            [
                name_en, name_am, description_en, description_am,
                base_price, stock_qty, condition, category,
                activeStatus, safeDeliveryType,
                safeDeliveryType === 'custom' ? (custom_delivery_fee || null) : null,
                req.params.id
            ]
        );

        if (bulk_discounts !== undefined) {
            const discounts = typeof bulk_discounts === 'string' ? JSON.parse(bulk_discounts) : bulk_discounts;
            // FIX: Consistent table name
            await connection.query(
                `DELETE FROM product_bulk_discounts WHERE product_id = ?`,
                [req.params.id]
            );
            if (Array.isArray(discounts) && discounts.length > 0) {
                const discountValues = discounts.map(d => [
                    req.params.id, d.min_qty, d.max_qty || null, d.discount_percent
                ]);
                await connection.query(
                    `INSERT INTO product_bulk_discounts (product_id, min_qty, max_qty, discount_percent) VALUES ?`,
                    [discountValues]
                );
            }
        }

        await connection.commit();
        res.json({ success: true });
    } catch (err) {
        await connection.rollback();
        console.error("Edit Error:", err);
        res.status(500).json({ error: err.message });
    } finally {
        connection.release();
    }
});

// DELETE product
app.delete('/api/products/:id', authenticateToken, async (req, res) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [products] = await connection.query(
            "SELECT seller_id FROM products WHERE id = ?",
            [req.params.id]
        );
        if (products.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: "Product not found" });
        }
        if (parseInt(products[0].seller_id) !== parseInt(req.user.id)) {
            await connection.rollback();
            return res.status(403).json({ error: "Unauthorized" });
        }

        // 1. Delete order_items referencing this product (FK child — must go first)
        await connection.query("DELETE FROM order_items WHERE product_id = ?", [req.params.id]);

        // 2. Delete product images from disk
        const [images] = await connection.query(
            "SELECT image_path FROM product_images WHERE product_id = ?",
            [req.params.id]
        );
        images.forEach(img => {
            const fullPath = path.join(__dirname, 'public', img.image_path);
            try { if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath); } catch (e) {}
        });

        // 3. Delete product images & discounts records
        await connection.query("DELETE FROM product_images WHERE product_id = ?", [req.params.id]);
        await connection.query("DELETE FROM product_bulk_discounts WHERE product_id = ?", [req.params.id]);

        // 4. Delete the product itself (account untouched)
        await connection.query("DELETE FROM products WHERE id = ?", [req.params.id]);

        await connection.commit();
        res.json({ success: true, message: "Product deleted." });
    } catch (err) {
        await connection.rollback();
        console.error("Delete Error:", err);
        res.status(500).json({ error: err.message });
    } finally {
        connection.release();
    }
});

// ================= SELLER ORDER & CUSTOMER ROUTES =================

// FIX: This is the route the frontend calls. Was missing — only /api/seller/orders-workflow existed.
// Now returns data with both 'status' AND 'payment_status' plus delivery address fields
// so the frontend filter on o.status works correctly.
app.get('/api/seller/orders', authenticateToken, async (req, res) => {
    const sellerId = req.user.id;
    try {
        const [orders] = await db.execute(`
            SELECT 
                o.id AS order_id,
                o.id,
                o.status,
                o.payment_status,
                o.created_at,
                o.total_amount,
                u.User_name,
                u.phone_number,
                a.city,
                a.subcity_region AS region,
                a.specific_address AS street_address,
                a.phone_number AS delivery_phone,
                (
                    SELECT GROUP_CONCAT(p.name_en SEPARATOR ', ')
                    FROM order_items oi
                    JOIN products p ON oi.product_id = p.id
                    WHERE oi.order_id = o.id AND p.seller_id = ?
                ) AS products_list
            FROM orders o
            JOIN users u ON o.user_id = u.id
            JOIN addresses a ON o.address_id = a.id
            WHERE EXISTS (
                SELECT 1 FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = o.id AND p.seller_id = ?
            )
            ORDER BY o.created_at DESC
        `, [sellerId, sellerId]);
        res.json(orders || []);
    } catch (err) {
        console.error("Seller Orders Error:", err);
        res.status(500).json({ error: "Failed to fetch orders." });
    }
});

// ── GET /api/seller/order-items ─────────────────────────────
// Returns per-item rows for this seller — drives pending/ship/cancelled tabs
app.get('/api/seller/order-items', authenticateToken, async (req, res) => {
    const sellerId = req.user.id;
    try {
        const [items] = await db.execute(`
            SELECT
                oi.id                                        AS item_id,
                oi.order_id,
                oi.quantity,
                oi.price_at_purchase,
                COALESCE(oi.item_status, o.status)           AS item_status,
                o.status                                     AS order_status,
                o.created_at,
                p.name_en                                    AS product_name,
                p.id                                         AS product_id,
                u.User_name                                  AS buyer_name,
                u.phone_number                               AS buyer_phone,
                a.city,
                a.subcity_region,
                a.specific_address
            FROM order_items oi
            JOIN products p  ON oi.product_id = p.id
            JOIN orders o    ON oi.order_id   = o.id
            JOIN users u     ON o.user_id     = u.id
            JOIN addresses a ON o.address_id  = a.id
            WHERE p.seller_id = ?
            ORDER BY oi.id DESC
        `, [sellerId]);
        res.json(items || []);
    } catch (err) {
        console.error('Seller Order-Items Error:', err);
        res.status(500).json({ error: 'Failed to fetch order items.' });
    }
});

// ── PATCH /api/seller/order-items/:itemId/ship ──────────────
app.patch('/api/seller/order-items/:itemId/ship', authenticateToken, async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const [[item]] = await conn.execute(
            `SELECT oi.id, oi.item_status, oi.delivery_handler, oi.order_id, p.seller_id
             FROM order_items oi JOIN products p ON oi.product_id = p.id
             WHERE oi.id = ?`,
            [req.params.itemId]
        );
        if (!item) return res.status(404).json({ error: 'Item not found.' });
        if (parseInt(item.seller_id) !== parseInt(req.user.id))
            return res.status(403).json({ error: 'Unauthorized.' });
        if (item.delivery_handler !== 'seller')
            return res.status(400).json({ error: 'This item is platform-handled.' });
        if (item.item_status !== 'waiting_seller_shipment')
            return res.status(400).json({ error: `Item not awaiting shipment (current: ${item.item_status}).` });
        await conn.execute(
            `UPDATE order_items SET item_status = 'shipped' WHERE id = ?`, [req.params.itemId]
        );
        await checkOrderCompletion(conn, item.order_id);
        await conn.commit();
        res.json({ success: true, message: 'Item marked as shipped.' });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// GET seller customers
app.get('/api/seller/customers', authenticateToken, async (req, res) => {
    try {
        const sellerId = req.user.id;
        const sql = `
            SELECT 
                u.id,
                u.User_name,
                a.phone_number,
                COUNT(DISTINCT o.id) AS total_orders,
                SUM(oi.price_at_purchase * oi.quantity) AS total_spent,
                MAX(o.created_at) AS last_order_date
            FROM users u
            JOIN orders o ON u.id = o.user_id
            JOIN addresses a ON o.address_id = a.id
            JOIN order_items oi ON o.id = oi.order_id
            JOIN products p ON oi.product_id = p.id
            WHERE p.seller_id = ? AND o.status NOT IN ('Cancelled', 'Rejected')
            GROUP BY u.id, u.User_name, a.phone_number
            ORDER BY last_order_date DESC
        `;
        const [customers] = await db.execute(sql, [sellerId]);
        res.json(customers || []);
    } catch (err) {
        console.error("Customers Error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// ================= CART ROUTES =================

app.get('/api/cart', authenticateToken, async (req, res) => {
    try {
        const [items] = await db.execute(`
            SELECT
                c.id            AS cart_id,
                c.quantity,
                p.id            AS product_id,
                p.name_en,
                p.name_am,
                p.description_en,
                p.description_am,
                p.base_price,
                p.main_image,
                p.stock_qty,
                p.\`condition\`,
                p.category,
                u.id            AS seller_id,
                u.User_name     AS seller_name,
                u.role          AS seller_role,
                a.city
            FROM cart_items c
            JOIN products p  ON c.product_id = p.id
            JOIN users u     ON p.seller_id  = u.id
            LEFT JOIN addresses a
                ON a.user_id = u.id AND a.is_default = 1
            WHERE c.user_id = ?
        `, [req.user.id]);
        res.json(items);
    } catch (err) {
        console.error("Cart fetch error:", err);
        res.status(500).json({ error: "Failed to fetch cart" });
    }
});

app.post('/api/cart/add', authenticateToken, async (req, res) => {
    const { product_id, quantity } = req.body;
    if (!product_id || !quantity) return res.status(400).json({ error: "product_id and quantity required." });
    try {
        const [product] = await db.execute('SELECT seller_id, stock_qty FROM products WHERE id = ?', [product_id]);
        if (!product.length) return res.status(404).json({ error: "Product not found." });
        if (parseInt(product[0].seller_id) === parseInt(req.user.id)) {
            return res.status(403).json({ error: "You cannot buy your own product." });
        }
        await db.execute(
            `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
            [req.user.id, product_id, quantity]
        );
        res.json({ success: true });
    } catch (err) {
        console.error("Cart add error:", err);
        res.status(500).json({ error: "Database error" });
    }
});

app.put('/api/cart/update', authenticateToken, async (req, res) => {
    const { cart_item_id, new_quantity } = req.body;
    try {
        if (new_quantity < 1) {
            await db.execute('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [cart_item_id, req.user.id]);
        } else {
            await db.execute(
                'UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?',
                [new_quantity, cart_item_id, req.user.id]
            );
        }
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: "Update failed" }); }
});

app.delete('/api/cart/:id', authenticateToken, async (req, res) => {
    try {
        await db.execute('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: "Delete failed" }); }
});

// ================= ADDRESS ROUTES =================

app.get('/api/user/addresses', authenticateToken, async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM addresses WHERE user_id = ?', [req.user.id]);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: "Failed to fetch addresses" }); }
});

app.post('/api/user/addresses', authenticateToken, async (req, res) => {
    try {
        const {
            label, full_name, phone_number, city, subcity_region,
            specific_address, postal_code, landmark, is_default,
            destination_type, woreda
        } = req.body;

        // Validate required fields
        if (!full_name || !phone_number || !city || !specific_address) {
            return res.status(400).json({ error: "Required fields missing" });
        }

        // Ensure default address logic
        if (is_default) {
            await db.execute(
                'UPDATE addresses SET is_default = 0 WHERE user_id = ?',
                [req.user.id]
            );
        }

        // Prepare values safely
        const values = [
            req.user.id,
            label ?? null,
            full_name,
            phone_number,
            city,
            subcity_region ?? null,
            specific_address,
            postal_code ?? null,
            landmark ?? null,
            is_default ? 1 : 0,
            destination_type ?? 'addis_ababa',
            woreda ?? null
        ];

        await db.execute(
            `INSERT INTO addresses 
             (user_id, label, full_name, phone_number, city, subcity_region, 
              specific_address, postal_code, landmark, is_default,
              destination_type, woreda)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            values
        );

        res.json({ success: true });
    } catch (err) {
        console.error("Address insert error:", err);
        res.status(500).json({ error: "Database insertion failed" });
    }
});
// delete addrssess
app.delete('/api/user/addresses/:id', authenticateToken, async (req, res) => {
    try {
        await db.execute(
            'DELETE FROM addresses WHERE id = ? AND user_id = ?', 
            [req.params.id, req.user.id]
        );
        res.json({ success: true });
    } catch (err) { 
        res.status(500).json({ error: 'Delete failed' }); 
    }
});

// ================= ORDER ROUTES =================

// FIX: Sanitize selected_cart_ids to prevent SQL injection (parse as integers)
app.post('/api/orders/checkout', authenticateToken, async (req, res) => {
    const { address_id, selected_cart_ids } = req.body;
    if (!selected_cart_ids || selected_cart_ids.length === 0) {
        return res.status(400).json({ error: "No items selected for purchase." });
    }
    // FIX: Force all IDs to integers to prevent SQL injection
    const safeIds = selected_cart_ids.map(id => parseInt(id)).filter(id => !isNaN(id));
    if (safeIds.length === 0) return res.status(400).json({ error: "Invalid item selection." });

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const [items] = await conn.execute(
            `SELECT c.*, p.base_price, p.stock_qty FROM cart_items c
             JOIN products p ON c.product_id = p.id
             WHERE c.id IN (${safeIds.join(',')}) AND c.user_id = ?`,
            [req.user.id]
        );
        if (items.length === 0) throw new Error("Selected items not found");

        // Check stock availability
        for (const item of items) {
            if (item.quantity > item.stock_qty) {
                throw new Error(`Insufficient stock for product ID ${item.product_id}`);
            }
        }

        const total = items.reduce((sum, i) => sum + (i.base_price * i.quantity), 0);
        const [order] = await conn.execute(
            'INSERT INTO orders (user_id, address_id, total_amount, status, payment_status) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, address_id, total, 'Pending', 'Unpaid']
        );
        for (const i of items) {
            await conn.execute(
                'INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)',
                [order.insertId, i.product_id, i.quantity, i.base_price]
            );
            // Decrement stock
            await conn.execute(
                'UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?',
                [i.quantity, i.product_id]
            );
        }
        await conn.execute(
            `DELETE FROM cart_items WHERE id IN (${safeIds.join(',')}) AND user_id = ?`,
            [req.user.id]
        );
        await conn.commit();
        res.json({ success: true, orderId: order.insertId });
    } catch (err) {
        await conn.rollback();
        console.error("Checkout Error:", err);
        res.status(500).json({ error: "Checkout failed: " + err.message });
    } finally {
        conn.release();
    }
});

app.get('/api/user/orders', authenticateToken, async (req, res) => {
    try {
        const [orders] = await db.execute(`
            SELECT o.*, a.city, a.label AS address_name
            FROM orders o
            JOIN addresses a ON o.address_id = a.id
            WHERE o.user_id = ? ORDER BY o.created_at DESC
        `, [req.user.id]);

        // Attach items with delivery status to each order
        for (const order of orders) {
            const [items] = await db.execute(`
                SELECT
                    oi.id, oi.quantity, oi.price_at_purchase,
                    COALESCE(oi.item_status, o2.status) AS item_status,
                    oi.secret_code, oi.buyer_accepted,
                    p.name_en, p.main_image
                FROM order_items oi
                JOIN products p  ON oi.product_id = p.id
                JOIN orders o2   ON oi.order_id   = o2.id
                WHERE oi.order_id = ?
            `, [order.id]);
            order.items = items;
        }

        res.json(orders);
    } catch (err) { res.status(500).json({ error: 'Failed to fetch history' }); }
});

app.patch('/api/orders/:id/cancel', authenticateToken, async (req, res) => {
    try {
        const [orders] = await db.execute(
            'SELECT created_at, status FROM orders WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );
        if (orders.length === 0) return res.status(404).json({ error: "Order not found" });
        const order = orders[0];
        const diffInMinutes = (new Date() - new Date(order.created_at)) / 1000 / 60;
        if (diffInMinutes > 5) {
            return res.status(403).json({ error: "Cancellation window (5 mins) has expired." });
        }
        if (order.status !== 'Pending') {
            return res.status(400).json({ error: "Only pending orders can be cancelled." });
        }
        await db.execute(
            'UPDATE orders SET status = "Cancelled", payment_status = "Cancelled" WHERE id = ?',
            [req.params.id]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/orders/:id/submit-proof', authenticateToken, upload.single('screenshot'), async (req, res) => {
    const orderId = req.params.id;
    const refNumber = req.body.reference;
    if (!req.file) return res.status(400).json({ error: "Screenshot file is required" });
    if (!refNumber) return res.status(400).json({ error: "Reference number is required" });
    try {
        const filename = `proof_${orderId}_${Date.now()}.webp`;
        const filepath = path.join(__dirname, 'public/uploads', filename);
        await sharp(req.file.buffer).resize(800).webp().toFile(filepath);
        const dbPath = `/uploads/${filename}`;
        const [result] = await db.query(
            `UPDATE orders SET 
             payment_reference = ?,
             proof_image = ?,
             status = 'Processing',
             payment_status = 'Pending Verification'
             WHERE id = ? AND user_id = ?`,
            [refNumber, dbPath, orderId, req.user.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: "Order not found or not yours." });
        res.json({ success: true });
    } catch (err) {
        console.error("Proof submit error:", err);
        res.status(500).json({ error: "Database error." });
    }
});

// ================= WISHLIST ROUTES =================

app.post('/api/wishlist/add', authenticateToken, async (req, res) => {
    const { product_id } = req.body;
    try {
        await db.execute(
            'INSERT IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)',
            [req.user.id, product_id]
        );
        res.json({ success: true, message: "Added to wishlist" });
    } catch (err) { res.status(500).json({ error: "Failed to add to wishlist" }); }
});

app.get('/api/wishlist', authenticateToken, async (req, res) => {
    try {
        const [items] = await db.execute(`
            SELECT w.id AS wishlist_id, p.id AS product_id, p.name_en, p.base_price, p.main_image
            FROM wishlist w
            JOIN products p ON w.product_id = p.id
            WHERE w.user_id = ? ORDER BY w.created_at DESC
        `, [req.user.id]);
        res.json(items);
    } catch (err) { res.status(500).json({ error: "Failed to fetch wishlist" }); }
});

app.delete('/api/wishlist/:id', authenticateToken, async (req, res) => {
    try {
        await db.execute('DELETE FROM wishlist WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: "Delete failed" }); }
});

app.get('/api/wishlist/count', authenticateToken, async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT COUNT(*) as count FROM wishlist WHERE user_id = ?',
            [req.user.id]
        );
        res.json({ count: rows[0].count });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
// ================= ADMIN ROUTES =================
app.get('/api/admin/orders', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [orders] = await db.execute(`
            SELECT 
                o.*,
                u.User_name,
                a.phone_number AS delivery_phone,
                a.city,
                a.subcity_region,
                a.specific_address,
                a.landmark,
                a.woreda,
                a.destination_type
            FROM orders o
            JOIN users u ON o.user_id = u.id
            JOIN addresses a ON o.address_id = a.id
            ORDER BY o.created_at DESC
        `);

        // Attach items with delivery_handler + seller info to each order
        for (const order of orders) {
            const [items] = await db.execute(`
                SELECT
                    oi.id            AS item_id,
                    oi.quantity,
                    oi.price_at_purchase,
                    COALESCE(oi.item_status, o2.status) AS item_status,
                    COALESCE(oi.delivery_handler, 'seller') AS delivery_handler,
                    p.name_en        AS product_name,
                    p.seller_id,
                    u_seller.User_name  AS seller_name,
                    u_seller.phone_number AS seller_phone,
                    u_seller.role    AS seller_role
                FROM order_items oi
                JOIN products p      ON oi.product_id = p.id
                JOIN orders o2       ON oi.order_id   = o2.id
                JOIN users u_seller  ON p.seller_id   = u_seller.id
                WHERE oi.order_id = ?
            `, [order.id]);
            order.items = items;
        }

        res.json(orders);
    } catch (err) {
        console.error("Admin Orders Error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

app.patch('/api/admin/orders/:id/verify', authenticateToken, isAdmin, async (req, res) => {
    const { id } = req.params;
    const { action } = req.body;
    try {
        let newPaymentStatus, newOrderStatus;
        if (action === 'approve') {
            newPaymentStatus = 'Paid';
            newOrderStatus = 'Approved';
        } else if (action === 'reject') {
            newPaymentStatus = 'Unpaid';
            newOrderStatus = 'Cancelled';
        } else {
            return res.status(400).json({ success: false, error: "Invalid action. Use 'approve' or 'reject'." });
        }
        const [result] = await db.execute(
            "UPDATE orders SET payment_status = ?, status = ? WHERE id = ?",
            [newPaymentStatus, newOrderStatus, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: "Order not found." });
        }
        res.json({ success: true, message: `Order ${newOrderStatus}` });
    } catch (err) {
        console.error("Admin Verify Error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/admin/users', authenticateToken, isAdmin, async (req, res) => {
    try {
        const search = req.query.search ? '%' + req.query.search + '%' : null;
        let sql = `SELECT id, User_name, User_name AS name, phone_number, role, status, suspended_until, suspend_reason
                   FROM users WHERE role != 'admin'`;
        const params = [];
        if (search) {
            sql += ' AND (User_name LIKE ? OR phone_number LIKE ?)';
            params.push(search, search);
        }
        sql += ' ORDER BY created_at DESC';
        const [users] = await db.execute(sql, params);
        res.json(users);
    } catch (err) {
        console.error("Fetch Users Error:", err);
        res.status(500).json({ error: "Failed to fetch users." });
    }
});
//
// ══════════════════════════════════════════════════════════════
//  DELETE /api/admin/orders/:id
//
//  Replace YOUR_MIDDLEWARE with your existing auth middleware
//  (the same one you use on your GET /api/admin/orders route)
//
//  Example: app.delete(..., authenticateToken, async ...
// ══════════════════════════════════════════════════════════════

// 1. Single order delete
// DELETE /api/admin/orders/:id
app.delete('/api/admin/orders/:id', authenticateToken, async (req, res) => {
    const orderId = parseInt(req.params.id);
    if (isNaN(orderId)) {
        return res.status(400).json({ success: false, error: 'Invalid order ID' });
    }
    try {
        const [result] = await db.query('DELETE FROM orders WHERE id = ?', [orderId]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: `Order #${orderId} not found` });
        }
        res.json({ success: true, message: `Order #${orderId} deleted` });
    } catch (err) {
        console.error('Delete order error:', err);
        res.status(500).json({ success: false, error: 'Failed to delete order' });
    }
});


// 2. Bulk delete — called when "Delete All Matching" is used
// POST /api/admin/orders/bulk-delete
// Body: { ids: [1, 2, 3, ...] }
//
// IMPORTANT: Register this route BEFORE any route with /:id
// so Express does not treat "bulk-delete" as an :id parameter
app.post('/api/admin/orders/bulk-delete', authenticateToken, async (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ success: false, error: 'No IDs provided' });
    }
    // Validate all IDs are numbers
    const cleanIds = ids.map(id => parseInt(id)).filter(id => !isNaN(id));
    if (cleanIds.length === 0) {
        return res.status(400).json({ success: false, error: 'No valid IDs provided' });
    }
    try {
        const placeholders = cleanIds.map(() => '?').join(',');
        const [result] = await db.query(
            `DELETE FROM orders WHERE id IN (${placeholders})`,
            cleanIds
        );
        res.json({
            success: true,
            deleted: result.affectedRows,
            message: `${result.affectedRows} order(s) deleted`
        });
    } catch (err) {
        console.error('Bulk delete error:', err);
        res.status(500).json({ success: false, error: 'Bulk delete failed' });
    }
});


// Route to update user status (Ban/Suspend)
app.patch('/api/admin/users/:id/status', authenticateToken, async (req, res) => {
    const { status, suspended_until, suspended_reason } = req.body;
    const userId = req.params.id;

    try {
        await db.query(
            "UPDATE users SET status = ?, suspended_until = ?, suspend_reason = ? WHERE id = ?",
            [status, suspended_until, suspended_reason, userId]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
// delete user
// DELETE /api/admin/users/:id
// DELETE /api/admin/users/:id
// DELETE /api/admin/users/:id
app.delete('/api/admin/users/:id', authenticateToken, async (req, res) => {
    const userId = req.params.id;
    const connection = await db.getConnection(); // Use a transaction for safety

    try {
        await connection.beginTransaction();

        // 1. Get this seller's product IDs (needed to target order_items)
        const [sellerProducts] = await connection.query(
            "SELECT id FROM products WHERE seller_id = ?", [userId]
        );
        const productIds = sellerProducts.map(p => p.id);

        // 2. Delete order_items referencing this seller's products (FK child — must go first)
        if (productIds.length > 0) {
            const placeholders = productIds.map(() => '?').join(',');
            await connection.query(
                `DELETE FROM order_items WHERE product_id IN (${placeholders})`, productIds
            );
        }

        // 3. Delete order_items for this user's own orders (as a buyer)
        await connection.query(
            "DELETE oi FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.user_id = ?", [userId]
        );

        // 4. Delete user's orders
        await connection.query("DELETE FROM orders WHERE user_id = ?", [userId]);

        // 5. Delete related product data (images, discounts)
        if (productIds.length > 0) {
            const placeholders = productIds.map(() => '?').join(',');
            await connection.query(`DELETE FROM product_images WHERE product_id IN (${placeholders})`, productIds);
            await connection.query(`DELETE FROM product_bulk_discounts WHERE product_id IN (${placeholders})`, productIds);
        }

        // 6. Delete user's products (now safe — FK children removed)
        await connection.query("DELETE FROM products WHERE seller_id = ?", [userId]);

        // 7. Delete wishlist & cart entries
        await connection.query("DELETE FROM wishlist WHERE user_id = ?", [userId]);
        await connection.query("DELETE FROM cart_items WHERE user_id = ?", [userId]);

        // 8. Finally, delete the user
        const [result] = await connection.query("DELETE FROM users WHERE id = ?", [userId]);

        await connection.commit();
        res.json({ success: true, message: "User and all related data purged." });
    } catch (err) {
        await connection.rollback();
        res.status(500).json({ success: false, error: "Hard reset failed: " + err.message });
    } finally {
        connection.release();
    }
});
// Route to update user status (Ban/Suspend)



// ═══════════════════════════════════════════════════════════
//  DELIVERY AGENT — Registration, Profile & Status Routes
// ═══════════════════════════════════════════════════════════

// ── POST /api/admin/agents ──────────────────────────────────
// Admin creates a delivery agent account directly (no invite code needed)
app.post('/api/admin/agents', authenticateToken, isAdmin, async (req, res) => {
    const { name, phone, region } = req.body;
    if (!name || !phone) {
        return res.status(400).json({ error: 'Name and phone are required.' });
    }
    if (!validatePhone(phone)) {
        return res.status(400).json({ error: 'Phone must be 10 digits starting with 09 or 07.' });
    }
    try {
        const [existing] = await db.query(
            'SELECT id FROM users WHERE phone_number = ?', [phone]
        );
        if (existing.length > 0) {
            return res.status(409).json({ error: 'This phone number is already registered.' });
        }
        const otp    = Math.floor(100000 + Math.random() * 900000);
        const expiry = new Date(Date.now() + 100 * 365 * 24 * 60 * 60000); // permanent

        // Explicitly set role = 'agent' — never rely on column default
        const [result] = await db.query(
            `INSERT INTO users (User_name, phone_number, role, region, is_online, otp_code, otp_expiry, status)
             VALUES (?, ?, 'agent', ?, 0, ?, ?, 'active')`,
            [name, phone, region || null, otp, expiry]
        );

        // Verify the row was saved with the correct role
        const [[saved]] = await db.query(
            `SELECT id, role FROM users WHERE id = ?`, [result.insertId]
        );
        if (!saved || saved.role !== 'agent') {
            // Role ENUM does not include 'agent' — delete the bad row and report
            await db.query(`DELETE FROM users WHERE id = ?`, [result.insertId]);
            return res.status(500).json({
                error: "Agent role not accepted by database. Run this SQL fix first:\n" +
                       "ALTER TABLE users MODIFY COLUMN role ENUM('admin','customer','agent') NOT NULL DEFAULT 'customer';"
            });
        }

        res.json({ success: true, otp, message: 'Agent created. Share the OTP with the agent to log in.' });
    } catch (err) {
        console.error('Create Agent Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── PATCH /api/agent/status ─────────────────────────────────
// Agent toggles their own online/offline status
app.patch('/api/agent/status', authenticateToken, async (req, res) => {
    if (req.user.role !== 'agent') {
        return res.status(403).json({ error: 'Delivery agents only.' });
    }
    const { is_online } = req.body;
    if (typeof is_online === 'undefined') {
        return res.status(400).json({ error: 'is_online is required.' });
    }
    try {
        await db.execute(
            'UPDATE users SET is_online = ? WHERE id = ?',
            [is_online ? 1 : 0, req.user.id]
        );
        res.json({ success: true, is_online: !!is_online });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── GET /api/agent/profile ──────────────────────────────────
// Agent fetches their own profile + stats
app.get('/api/agent/profile', authenticateToken, async (req, res) => {
    if (req.user.role !== 'agent') {
        return res.status(403).json({ error: 'Delivery agents only.' });
    }
    try {
        const [[agent]] = await db.execute(
            `SELECT id, User_name AS name, phone_number AS phone,
                    region, is_online, status, created_at
             FROM users WHERE id = ?`,
            [req.user.id]
        );
        if (!agent) return res.status(404).json({ error: 'Agent not found.' });

        const [[stats]] = await db.execute(
            `SELECT
                COUNT(*)                                              AS total,
                SUM(status = 'delivered')                            AS delivered,
                SUM(status NOT IN ('delivered','cancelled'))         AS active,
                SUM(delivery_fee)                                    AS total_fees
             FROM deliveries WHERE agent_id = ?`,
            [req.user.id]
        );
        res.json({ ...agent, stats });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── PATCH /api/agent/profile ────────────────────────────────
// Agent updates their own name, phone, region
app.patch('/api/agent/profile', authenticateToken, async (req, res) => {
    if (req.user.role !== 'agent') {
        return res.status(403).json({ error: 'Delivery agents only.' });
    }
    const { name, region } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required.' });
    try {
        await db.execute(
            'UPDATE users SET User_name = ?, region = ? WHERE id = ?',
            [name, region || null, req.user.id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── GET /api/admin/agents ───────────────────────────────────
// Returns all delivery agents with name, phone, region, online status, active delivery count
app.get('/api/admin/agents', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [agents] = await db.execute(`
            SELECT
                u.id,
                u.User_name    AS name,
                u.phone_number AS phone,
                u.region,
                u.is_online,
                u.status,
                (SELECT COUNT(*) FROM deliveries d
                 WHERE d.agent_id = u.id
                   AND d.status NOT IN ('delivered','cancelled')) AS active_count,
                (SELECT COUNT(*) FROM deliveries d
                 WHERE d.agent_id = u.id
                   AND d.status = 'delivered')                    AS delivered_count
            FROM users u
            WHERE u.role = 'agent'
            ORDER BY u.is_online DESC, u.id ASC
        `);
        res.json(agents);
    } catch (err) {
        console.error('Agents fetch error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/admin/agents/:id/reset-otp ───────────────────
app.post('/api/admin/agents/:id/reset-otp', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [[agent]] = await db.execute(
            `SELECT id, User_name FROM users WHERE id = ? AND role = 'agent'`, [req.params.id]
        );
        if (!agent) return res.status(404).json({ error: 'Agent not found.' });
        const newOtp = Math.floor(100000 + Math.random() * 900000);
        await db.execute(
            `UPDATE users SET otp_code = ?, otp_expiry = DATE_ADD(NOW(), INTERVAL 100 YEAR) WHERE id = ?`,
            [newOtp, req.params.id]
        );
        res.json({ success: true, otp: newOtp });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── DELETE /api/admin/agents/:id ────────────────────────────
app.delete('/api/admin/agents/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [[agent]] = await db.execute(
            `SELECT id FROM users WHERE id = ? AND role = 'agent'`, [req.params.id]
        );
        if (!agent) return res.status(404).json({ error: 'Agent not found.' });
        await db.execute(`DELETE FROM users WHERE id = ?`, [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── PATCH /api/admin/deliveries/:itemId/reassign ────────────
// Admin manually reassigns a delivery to a different agent
app.patch('/api/admin/deliveries/:itemId/reassign', authenticateToken, isAdmin, async (req, res) => {
    const { agent_id } = req.body;
    if (!agent_id) return res.status(400).json({ error: 'agent_id is required.' });
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [[agent]] = await conn.execute(
            `SELECT id, User_name, status FROM users WHERE id = ? AND role = 'agent'`,
            [agent_id]
        );
        if (!agent) return res.status(404).json({ error: 'Agent not found.' });
        if (agent.status === 'inactive' || agent.status === 'suspended')
            return res.status(400).json({ error: `Agent account is ${agent.status}.` });

        const [[delivery]] = await conn.execute(
            `SELECT d.id, d.status, d.agent_id, oi.order_id
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             WHERE d.order_item_id = ?`,
            [req.params.itemId]
        );
        if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
        if (['delivered', 'cancelled'].includes(delivery.status))
            return res.status(400).json({ error: `Cannot reassign a ${delivery.status} delivery.` });

        await conn.execute(
            `UPDATE deliveries
             SET agent_id = ?, status = 'assigned', agent_submitted_code = NULL
             WHERE id = ?`,
            [agent_id, delivery.id]
        );
        await conn.execute(
            `UPDATE order_items SET item_status = 'assigned' WHERE id = ?`,
            [req.params.itemId]
        );

        await conn.commit();
        res.json({ success: true, message: `Reassigned to ${agent.User_name}.` });
    } catch (err) {
        await conn.rollback();
        console.error('Reassign error:', err);
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});


// ═══════════════════════════════════════════════════════════
//  DELIVERY SYSTEM — Routes & Helpers
// ═══════════════════════════════════════════════════════════

// ── Fee Tables ──────────────────────────────────────────────
const SUBCITY_FEES = {
    'Addis Ketema': 45, 'Akaky Kaliti': 70, 'Arada': 40,
    'Bole': 50, 'Gulele': 60, 'Kirkos': 45, 'Kolfe Keranio': 65,
    'Lideta': 45, 'Nifas Silk-Lafto': 55, 'Yeka': 55,
};
const CITY_FEES = {
    'Adama': 150, 'Bahir Dar': 250, 'Dessie': 260,
    'Dire Dawa': 220, 'Gondar': 280, 'Hawassa': 200,
    'Jimma': 180, 'Mekelle': 350,
};

function calcDeliveryFee(product, address) {
    // Per-product seller overrides
    if (product.delivery_type === 'free' || product.free_delivery) return 0;
    if (product.delivery_type === 'custom' && product.custom_delivery_fee != null) {
        return parseFloat(product.custom_delivery_fee);
    }
    // Default platform fee table
    if (address.city === 'Addis Ababa') {
        return SUBCITY_FEES[address.subcity_region] ?? 50;
    }
    return CITY_FEES[address.city] ?? 200;
}

function generateSecretCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

async function checkOrderCompletion(conn, orderId) {
    const [items] = await conn.execute(
        `SELECT item_status FROM order_items WHERE order_id = ?`, [orderId]
    );
    const allDelivered = items.length > 0 && items.every(i => i.item_status === 'delivered');
    const allDone      = items.length > 0 && items.every(i =>
        i.item_status === 'delivered' || i.item_status === 'shipped'
    );
    if (allDelivered) {
        await conn.execute(`UPDATE orders SET status = 'completed' WHERE id = ?`, [orderId]);
    } else if (allDone) {
        await conn.execute(`UPDATE orders SET status = 'partially_complete' WHERE id = ?`, [orderId]);
    }
}

// ── POST /api/orders/place ──────────────────────────────────
// Full order placement with delivery logic
app.post('/api/orders/place', authenticateToken, async (req, res) => {
    const { address_id, selected_cart_ids, payment_method } = req.body;
    if (!address_id) return res.status(400).json({ error: 'address_id is required.' });
    if (!Array.isArray(selected_cart_ids) || selected_cart_ids.length === 0)
        return res.status(400).json({ error: 'No items selected.' });

    const safeIds = selected_cart_ids.map(id => parseInt(id)).filter(id => !isNaN(id));
    if (!safeIds.length) return res.status(400).json({ error: 'Invalid item selection.' });

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [[address]] = await conn.execute(
            `SELECT city, subcity_region, specific_address, woreda FROM addresses WHERE id = ? AND user_id = ?`,
            [address_id, req.user.id]
        );
        if (!address) throw new Error('Address not found.');
        const deliveryRegion = address.city === 'Addis Ababa' ? 'INSIDE_ADDIS' : 'OUTSIDE_ADDIS';

        // Buyer info for notifications
        const [[buyer]] = await conn.execute(
            `SELECT User_name, email, telegram_chat_id FROM users WHERE id = ?`, [req.user.id]
        );

        const [cartItems] = await conn.execute(
            `SELECT c.id AS cart_id, c.quantity,
                    p.id AS product_id, p.name_en, p.base_price, p.stock_qty,
                    p.seller_id, p.free_delivery, p.delivery_type, p.custom_delivery_fee,
                    u.role AS seller_role
             FROM cart_items c
             JOIN products p ON c.product_id = p.id
             JOIN users u ON p.seller_id = u.id
             WHERE c.id IN (${safeIds.join(',')}) AND c.user_id = ?`,
            [req.user.id]
        );
        if (!cartItems.length) throw new Error('Cart items not found.');

        for (const item of cartItems) {
            if (item.quantity > item.stock_qty)
                throw new Error(`Insufficient stock for product ID ${item.product_id}`);
        }

        const itemsTotal   = cartItems.reduce((s, i) => s + i.base_price * i.quantity, 0);
        const deliveryFees = cartItems.reduce((s, i) => s + calcDeliveryFee(i, address), 0);
        const grandTotal   = itemsTotal + deliveryFees;

        const isCOD           = !payment_method || payment_method === 'COD';
        const initPayStatus   = isCOD ? 'COD' : 'Unpaid';
        // COD orders skip payment verification — start as Approved immediately
        const initOrderStatus = isCOD ? 'Approved' : 'Pending';

        const [orderResult] = await conn.execute(
            `INSERT INTO orders (user_id, address_id, total_amount, status, payment_status)
             VALUES (?, ?, ?, ?, ?)`,
            [req.user.id, address_id, grandTotal, initOrderStatus, initPayStatus]
        );
        const orderId = orderResult.insertId;
        const productsSummary = cartItems.map(i => i.name_en).join(', ');

        for (const item of cartItems) {
            const isPlatform = item.seller_role === 'admin';
            const handler    = isPlatform ? 'platform' : 'seller';
            const fee        = calcDeliveryFee(item, address);
            const status     = isPlatform ? 'assigned' : 'waiting_seller_shipment';

            const [ir] = await conn.execute(
                `INSERT INTO order_items
                    (order_id, product_id, quantity, price_at_purchase,
                     delivery_handler, delivery_fee, delivery_region, item_status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [orderId, item.product_id, item.quantity, item.base_price,
                 handler, fee, deliveryRegion, status]
            );
            const orderItemId = ir.insertId;

            if (isPlatform) {
                // Smart agent: online + active + region-matched, least-busy
                const [[agentRow]] = await conn.execute(
                    `SELECT u.id, u.User_name, u.email, u.telegram_chat_id
                     FROM users u
                     LEFT JOIN deliveries d ON d.agent_id = u.id
                       AND d.status NOT IN ('delivered','cancelled')
                     WHERE u.role = 'agent' AND u.status = 'active' AND u.is_online = 1
                       AND (u.region = ? OR u.region IS NULL OR u.region = '')
                     GROUP BY u.id ORDER BY COUNT(d.id) ASC LIMIT 1`,
                    [deliveryRegion]
                );
                // Fallback: any active online agent
                let agent = agentRow;
                if (!agent) {
                    const [[fb]] = await conn.execute(
                        `SELECT u.id, u.User_name, u.email, u.telegram_chat_id
                         FROM users u
                         LEFT JOIN deliveries d ON d.agent_id = u.id AND d.status NOT IN ('delivered','cancelled')
                         WHERE u.role = 'agent' AND u.status = 'active' AND u.is_online = 1
                         GROUP BY u.id ORDER BY COUNT(d.id) ASC LIMIT 1`
                    );
                    agent = fb || null;
                }

                const dStatus = agent ? 'assigned' : 'unassigned';
                await conn.execute(
                    `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status)
                     VALUES (?, ?, ?, ?)`,
                    [orderItemId, agent ? agent.id : null, fee, dStatus]
                );

                if (!agent) {
                    await conn.execute(`UPDATE order_items SET item_status = 'unassigned' WHERE id = ?`, [orderItemId]);
                    if (process.env.ADMIN_TELEGRAM_CHAT_ID) {
                        notify.sendToAgent(null, process.env.ADMIN_TELEGRAM_CHAT_ID,
                            `🚨 No agent available for Order #${orderId} (${item.name_en}). Buyer: ${buyer.User_name}. Please assign manually in admin dashboard.`
                        ).catch(() => {});
                    }
                } else {
                    notify.sendToAgent(
                        agent.phone_number,
                        agent.telegram_chat_id,
                        `🚚 New delivery assigned!\nOrder #${orderId}\nProduct: ${item.name_en}\nBuyer: ${buyer.User_name}\nDeliver to: ${address.city}${address.subcity_region ? ', ' + address.subcity_region : ''}\nAddress: ${address.specific_address || 'See dashboard'}\nFee: ${fee} ETB`
                    ).catch(() => {});
                }
            }

            await conn.execute(
                `UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?`,
                [item.quantity, item.product_id]
            );
        }

        await conn.execute(
            `DELETE FROM cart_items WHERE id IN (${safeIds.join(',')}) AND user_id = ?`,
            [req.user.id]
        );

        await conn.commit();
        res.json({ success: true, orderId, deliveryRegion, grandTotal, deliveryFees, itemsTotal });

        // Notify buyer if COD (instant approval)
        if (isCOD && buyer.email) {
            notify.sendEmail(
                buyer.email,
                `✅ Order #${orderId} Confirmed — EthioMarket`,
                `<p>Hi <strong>${buyer.User_name}</strong>, your COD order has been confirmed!</p>
                 <p>Items: ${productsSummary}<br>Total: <strong>${grandTotal} ETB</strong></p>
                 <p>Your delivery agent will contact you soon.</p>`
            ).catch(() => {});
        }
    } catch (err) {
        await conn.rollback();
        console.error('Order Place Error:', err);
        res.status(500).json({ error: 'Order failed: ' + err.message });
    } finally {
        conn.release();
    }
});

// ── GET /api/orders/:orderId/items ──────────────────────────
app.get('/api/orders/:orderId/items', authenticateToken, async (req, res) => {
    try {
        const [items] = await db.execute(
            `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity,
                    oi.price_at_purchase, oi.delivery_handler,
                    oi.delivery_fee, oi.delivery_region, oi.item_status,
                    oi.secret_code, oi.buyer_accepted,
                    p.name_en AS product_name, p.main_image,
                    d.id AS delivery_id, d.agent_id, d.status AS delivery_status,
                    u.User_name AS agent_name, u.phone_number AS agent_phone
             FROM order_items oi
             JOIN products p ON oi.product_id = p.id
             LEFT JOIN deliveries d ON d.order_item_id = oi.id
             LEFT JOIN users u ON d.agent_id = u.id
             WHERE oi.order_id = ?`,
            [req.params.orderId]
        );
        if (items.length > 0 && req.user.role !== 'admin') {
            const [[order]] = await db.execute(
                `SELECT user_id FROM orders WHERE id = ?`, [req.params.orderId]
            );
            const isBuyer = order && parseInt(order.user_id) === parseInt(req.user.id);

            // Also allow sellers who have at least one item in this order
            const [[sellerItem]] = await db.execute(
                `SELECT oi.id FROM order_items oi
                 JOIN products p ON oi.product_id = p.id
                 WHERE oi.order_id = ? AND p.seller_id = ? LIMIT 1`,
                [req.params.orderId, req.user.id]
            );
            const isSeller = !!sellerItem;

            if (!isBuyer && !isSeller) {
                return res.status(403).json({ error: 'Access denied.' });
            }
        }
        res.json(items);
    } catch (err) {
        console.error('Order Items Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/order-items/:itemId/accept ────────────────────
// Buyer accepts delivery → generates secret code
app.post('/api/order-items/:itemId/accept', authenticateToken, async (req, res) => {
    try {
        const [[item]] = await db.execute(
            `SELECT oi.id, oi.item_status, oi.buyer_accepted, oi.secret_code, o.user_id
             FROM order_items oi JOIN orders o ON oi.order_id = o.id
             WHERE oi.id = ?`,
            [req.params.itemId]
        );
        if (!item) return res.status(404).json({ error: 'Item not found.' });
        if (parseInt(item.user_id) !== parseInt(req.user.id))
            return res.status(403).json({ error: 'Unauthorized.' });
        if (item.buyer_accepted)
            return res.json({ success: true, secret_code: item.secret_code, already_accepted: true });

        const code = generateSecretCode();
        await db.execute(
            `UPDATE order_items SET buyer_accepted = 1, secret_code = ? WHERE id = ?`,
            [code, req.params.itemId]
        );
        res.json({ success: true, secret_code: code });
    } catch (err) {
        console.error('Accept Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── PATCH /api/deliveries/:itemId/status ────────────────────
// Agent advances delivery status (assigned → picked_up → on_the_way only)
app.patch('/api/deliveries/:itemId/status', authenticateToken, async (req, res) => {
    const { status } = req.body;
    const allowed = ['picked_up', 'on_the_way'];
    if (!allowed.includes(status))
        return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    try {
        const [[delivery]] = await db.execute(
            `SELECT d.id, d.status, d.agent_id FROM deliveries d
             WHERE d.order_item_id = ?`,
            [req.params.itemId]
        );
        if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
        if (parseInt(delivery.agent_id) !== parseInt(req.user.id))
            return res.status(403).json({ error: 'Not your delivery.' });

        const transitions = { assigned: 'picked_up', picked_up: 'on_the_way' };
        if (transitions[delivery.status] !== status)
            return res.status(400).json({ error: `Cannot go from ${delivery.status} to ${status}.` });

        await db.execute(
            `UPDATE deliveries SET status = ? WHERE id = ?`, [status, delivery.id]
        );
        await db.execute(
            `UPDATE order_items SET item_status = ? WHERE id = ?`, [status, req.params.itemId]
        );
        res.json({ success: true, new_status: status });
    } catch (err) {
        console.error('Status Update Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/deliveries/:itemId/submit-code ────────────────
// Agent submits buyer's secret code
app.post('/api/deliveries/:itemId/submit-code', authenticateToken, async (req, res) => {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Code is required.' });
    try {
        const [[delivery]] = await db.execute(
            `SELECT d.id, d.status, d.agent_id, oi.secret_code, oi.buyer_accepted
             FROM deliveries d JOIN order_items oi ON oi.id = d.order_item_id
             WHERE d.order_item_id = ?`,
            [req.params.itemId]
        );
        if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
        if (parseInt(delivery.agent_id) !== parseInt(req.user.id))
            return res.status(403).json({ error: 'Not your delivery.' });
        if (!delivery.buyer_accepted)
            return res.status(400).json({ error: 'Buyer has not accepted yet.' });
        if (delivery.status !== 'on_the_way')
            return res.status(400).json({ error: `Delivery must be on_the_way (currently: ${delivery.status}).` });
        if (!delivery.secret_code || code.toUpperCase() !== delivery.secret_code.toUpperCase())
            return res.status(400).json({ error: 'Incorrect code. Please verify with the buyer.' });

        await db.execute(
            `UPDATE deliveries SET status = 'pending_approval', agent_submitted_code = ? WHERE id = ?`,
            [code.toUpperCase(), delivery.id]
        );
        await db.execute(
            `UPDATE order_items SET item_status = 'pending_approval' WHERE id = ?`,
            [req.params.itemId]
        );
        res.json({ success: true, message: 'Code accepted. Awaiting admin approval.' });
    } catch (err) {
        console.error('Submit Code Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/admin/deliveries/:itemId/approve ──────────────
app.post('/api/admin/deliveries/:itemId/approve', authenticateToken, isAdmin, async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const [[delivery]] = await conn.execute(
            `SELECT d.id, d.status, d.agent_submitted_code, oi.secret_code, oi.order_id
             FROM deliveries d JOIN order_items oi ON oi.id = d.order_item_id
             WHERE d.order_item_id = ?`,
            [req.params.itemId]
        );
        if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
        if (delivery.status !== 'pending_approval')
            return res.status(400).json({ error: `Status is '${delivery.status}', not pending_approval.` });
        if (!delivery.agent_submitted_code ||
            delivery.agent_submitted_code.toUpperCase() !== delivery.secret_code.toUpperCase())
            return res.status(400).json({ error: 'Code mismatch. Cannot approve.' });

        await conn.execute(
            `UPDATE deliveries SET status = 'delivered', approved_at = NOW() WHERE id = ?`,
            [delivery.id]
        );
        await conn.execute(
            `UPDATE order_items SET item_status = 'delivered' WHERE id = ?`,
            [req.params.itemId]
        );
        await checkOrderCompletion(conn, delivery.order_id);
        await conn.commit();
        res.json({ success: true, message: 'Delivery approved and marked as delivered.' });
    } catch (err) {
        await conn.rollback();
        console.error('Approve Error:', err);
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// ── POST /api/admin/deliveries/:itemId/reject ───────────────
app.post('/api/admin/deliveries/:itemId/reject', authenticateToken, isAdmin, async (req, res) => {
    try {
        await db.execute(
            `UPDATE deliveries SET status = 'on_the_way', agent_submitted_code = NULL
             WHERE order_item_id = ?`,
            [req.params.itemId]
        );
        await db.execute(
            `UPDATE order_items SET item_status = 'on_the_way' WHERE id = ?`,
            [req.params.itemId]
        );
        res.json({ success: true, message: 'Rejected. Delivery reset to on_the_way.' });
    } catch (err) {
        console.error('Reject Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── GET /api/admin/deliveries/pending ──────────────────────
app.get('/api/admin/deliveries/pending', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT d.id AS delivery_id, d.order_item_id, d.delivery_fee, d.status,
                    d.agent_submitted_code, oi.secret_code, oi.order_id,
                    p.name_en AS product_name,
                    u_agent.User_name AS agent_name, u_agent.phone_number AS agent_phone,
                    u_buyer.User_name AS buyer_name, u_buyer.phone_number AS buyer_phone
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             JOIN products p ON oi.product_id = p.id
             LEFT JOIN users u_agent ON d.agent_id = u_agent.id
             JOIN orders o ON oi.order_id = o.id
             JOIN users u_buyer ON o.user_id = u_buyer.id
             WHERE d.status = 'pending_approval'
             ORDER BY d.id DESC`
        );
        res.json(rows);
    } catch (err) {
        console.error('Pending Deliveries Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── GET /api/admin/deliveries/unassigned ───────────────────
// Orders that have no delivery record yet — admin must assign an agent
app.get('/api/admin/deliveries/unassigned', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT
                oi.id          AS order_item_id,
                oi.order_id,
                oi.quantity,
                oi.price_at_purchase,
                COALESCE(oi.item_status, o.status) AS item_status,
                oi.delivery_handler,
                oi.delivery_region,
                p.name_en      AS product_name,
                u_buyer.User_name  AS buyer_name,
                u_buyer.phone_number AS buyer_phone,
                a.city, a.subcity_region,
                o.created_at,
                o.payment_status
            FROM order_items oi
            JOIN products p   ON oi.product_id = p.id
            JOIN orders o     ON oi.order_id   = o.id
            JOIN users u_buyer ON o.user_id    = u_buyer.id
            JOIN addresses a  ON o.address_id  = a.id
            WHERE NOT EXISTS (
                SELECT 1 FROM deliveries d WHERE d.order_item_id = oi.id
            )
            AND COALESCE(oi.item_status, o.status) NOT IN ('shipped','delivered','cancelled','Cancelled','Rejected')
            AND (oi.delivery_handler = 'platform' OR oi.delivery_handler IS NULL)
            ORDER BY o.created_at DESC
        `);
        res.json(rows);
    } catch (err) {
        console.error('Unassigned items error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/admin/deliveries/assign ──────────────────────
// Admin manually assigns an agent to an order item that has no delivery record
app.post('/api/admin/deliveries/assign', authenticateToken, isAdmin, async (req, res) => {
    const { order_item_id, agent_id } = req.body;
    if (!order_item_id || !agent_id)
        return res.status(400).json({ error: 'order_item_id and agent_id are required.' });

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // Validate agent
        const [[agent]] = await conn.execute(
            `SELECT id, User_name, status FROM users WHERE id = ? AND role = 'agent'`, [agent_id]
        );
        if (!agent) return res.status(404).json({ error: 'Agent not found.' });
        if (agent.status === 'inactive' || agent.status === 'suspended')
            return res.status(400).json({ error: `Agent account is ${agent.status}.` });

        // Validate order item
        const [[item]] = await conn.execute(
            `SELECT oi.id, oi.order_id, oi.delivery_fee
             FROM order_items oi
             WHERE oi.id = ?`, [order_item_id]
        );
        if (!item) return res.status(404).json({ error: 'Order item not found.' });

        // Check no delivery record exists yet
        const [[existing]] = await conn.execute(
            `SELECT id FROM deliveries WHERE order_item_id = ?`, [order_item_id]
        );
        if (existing) return res.status(400).json({ error: 'Delivery record already exists. Use reassign instead.' });

        // Create delivery record
        await conn.execute(
            `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status)
             VALUES (?, ?, ?, 'assigned')`,
            [order_item_id, agent_id, item.delivery_fee || 0]
        );

        // Update item_status
        await conn.execute(
            `UPDATE order_items SET item_status = 'assigned', delivery_handler = 'platform'
             WHERE id = ?`, [order_item_id]
        );

        await conn.commit();
        res.json({ success: true, message: `Assigned to ${agent.User_name}.` });
    } catch (err) {
        await conn.rollback();
        console.error('Assign error:', err);
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// ── GET /api/admin/deliveries ──────────────────────────────
app.get('/api/admin/deliveries', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT d.id AS delivery_id, d.order_item_id, d.agent_id,
                    d.delivery_fee, d.status AS delivery_status, d.approved_at,
                    oi.item_status, oi.delivery_region, oi.order_id,
                    p.name_en AS product_name,
                    u_agent.User_name AS agent_name, u_agent.phone_number AS agent_phone,
                    u_buyer.User_name AS buyer_name,
                    a.city, a.subcity_region
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             JOIN products p ON oi.product_id = p.id
             LEFT JOIN users u_agent ON d.agent_id = u_agent.id
             JOIN orders o ON oi.order_id = o.id
             JOIN users u_buyer ON o.user_id = u_buyer.id
             JOIN addresses a ON o.address_id = a.id
             ORDER BY d.id DESC`
        );
        res.json(rows);
    } catch (err) {
        console.error('All Deliveries Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── GET /api/agent/deliveries ──────────────────────────────
// Agent sees only their own assigned deliveries
app.get('/api/agent/deliveries', authenticateToken, async (req, res) => {
    if (req.user.role !== 'agent' && req.user.role !== 'admin')
        return res.status(403).json({ error: 'Access denied.' });
    try {
        const agentId = req.user.role === 'admin' ? req.query.agent_id : req.user.id;
        const [rows] = await db.execute(
            `SELECT d.id AS delivery_id, d.order_item_id, d.delivery_fee,
                    d.status AS delivery_status, d.agent_submitted_code, d.approved_at,
                    oi.item_status, oi.delivery_region, oi.order_id, oi.buyer_accepted,
                    p.name_en AS product_name,
                    u_buyer.User_name AS buyer_name, u_buyer.phone_number AS buyer_phone,
                    a.city, a.subcity_region, a.specific_address
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             JOIN products p ON oi.product_id = p.id
             JOIN orders o ON oi.order_id = o.id
             JOIN users u_buyer ON o.user_id = u_buyer.id
             JOIN addresses a ON o.address_id = a.id
             WHERE d.agent_id = ?
             ORDER BY FIELD(d.status,'on_the_way','assigned','picked_up','pending_approval','delivered','cancelled'), d.id DESC`,
            [agentId]
        );
        res.json(rows);
    } catch (err) {
        console.error('Agent Deliveries Error:', err);
        res.status(500).json({ error: err.message });
    }
});




// ── GET /api/cart/delivery-estimate ────────────────────────
// Returns real per-item delivery fees for cart preview
app.get('/api/cart/delivery-estimate', authenticateToken, async (req, res) => {
    const { address_id, cart_ids } = req.query;
    if (!address_id) return res.status(400).json({ error: 'address_id required.' });
    try {
        const [[address]] = await db.execute(
            `SELECT city, subcity_region FROM addresses WHERE id = ? AND user_id = ?`,
            [address_id, req.user.id]
        );
        if (!address) return res.status(404).json({ error: 'Address not found.' });

        let whereClause = 'c.user_id = ?';
        const params = [req.user.id];
        if (cart_ids) {
            const ids = cart_ids.split(',').map(Number).filter(Boolean);
            if (ids.length) whereClause += ` AND c.id IN (${ids.join(',')})`;
        }

        const [items] = await db.execute(
            `SELECT c.id AS cart_id, c.quantity, p.base_price,
                    p.free_delivery, p.delivery_type, p.custom_delivery_fee,
                    u.role AS seller_role
             FROM cart_items c
             JOIN products p ON c.product_id = p.id
             JOIN users u ON p.seller_id = u.id
             WHERE ${whereClause}`,
            params
        );

        let totalDelivery = 0;
        let totalItems    = 0;
        const breakdown   = items.map(i => {
            const fee      = calcDeliveryFee(i, address);
            totalDelivery += fee;
            totalItems    += i.base_price * i.quantity;
            return { cart_id: i.cart_id, delivery_fee: fee };
        });

        res.json({
            breakdown,
            total_delivery: totalDelivery,
            total_items:    totalItems,
            grand_total:    totalItems + totalDelivery,
            city:           address.city,
            subcity:        address.subcity_region,
            is_addis:       address.city === 'Addis Ababa',
        });
    } catch (err) {
        console.error('Delivery estimate error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── PATCH /api/deliveries/:itemId/status — notify buyer on on_the_way ──
// (replaces the original route — adds buyer notification)
// The original route is kept as-is but we add notification for on_the_way.
// Insert AFTER the existing route by searching for the unique comment:

// ── STALE DELIVERY CRON (runs every hour) ───────────────────
cron.schedule('0 * * * *', async () => {
    try {
        // Agents assigned >24h without pickup
        const [stale] = await db.execute(`
            SELECT d.created_at, oi.order_id, p.name_en AS product_name,
                   u.User_name, u.email, u.telegram_chat_id
            FROM deliveries d
            JOIN order_items oi ON oi.id = d.order_item_id
            JOIN products p     ON oi.product_id = p.id
            JOIN users u        ON d.agent_id = u.id
            WHERE d.status = 'assigned'
              AND d.created_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `);
        for (const d of stale) {
            const hours = Math.floor((Date.now() - new Date(d.created_at)) / 3600000);
            notify.sendToAgent(
                null,
                d.telegram_chat_id,
                `⏰ Reminder: Order #${d.order_id} (${d.product_name}) was assigned ${hours}h ago and has not been picked up. Please action it or contact admin.`
            ).catch(() => {});
            if (d.email) {
                notify.sendEmail(
                    d.email,
                    `⏰ Pickup Reminder — Order #${d.order_id}`,
                    `<p>Hi ${d.User_name}, Order #${d.order_id} (${d.product_name}) has been waiting ${hours} hours for pickup. Please collect it or notify admin.</p>`
                ).catch(() => {});
            }
        }
        // Unassigned deliveries >6h — alert admin
        const [unassigned] = await db.execute(`
            SELECT d.created_at, oi.order_id, p.name_en AS product_name,
                   u_b.User_name AS buyer_name
            FROM deliveries d
            JOIN order_items oi ON oi.id = d.order_item_id
            JOIN products p     ON oi.product_id = p.id
            JOIN orders o       ON oi.order_id = o.id
            JOIN users u_b      ON o.user_id = u_b.id
            WHERE d.agent_id IS NULL
              AND d.status = 'unassigned'
              AND d.created_at < DATE_SUB(NOW(), INTERVAL 6 HOUR)
        `);
        for (const d of unassigned) {
            const hours = Math.floor((Date.now() - new Date(d.created_at)) / 3600000);
            if (process.env.ADMIN_TELEGRAM_CHAT_ID) {
                notify.sendToAgent(null, process.env.ADMIN_TELEGRAM_CHAT_ID,
                    `🚨 Unassigned delivery alert!\nOrder #${d.order_id} (${d.product_name}) has had no agent for ${hours}h.\nBuyer: ${d.buyer_name}\nPlease assign in admin dashboard.`
                ).catch(() => {});
            }
        }
    } catch (err) { console.error('[CRON] stale check error:', err.message); }
});

// ================= START SERVER =================
app.listen(PORT, () => console.log(`🚀 Server running: http://localhost:${PORT}`));