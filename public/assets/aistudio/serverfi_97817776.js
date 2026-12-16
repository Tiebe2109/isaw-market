const express = require('express');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = 'ETHIO_MARKET_2026';

app.use(express.json());
app.use(cors());
app.use(express.static('public'));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

const uploadDir = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '', 
    database: 'ecommerce'
});
// Add this right after you define your 'db' pool
db.getConnection()
    .then(connection => {
        console.log("✅ Database Connected Successfully on Port 3000");
        connection.release();
    })
    .catch(err => {
        console.error("❌ DATABASE CONNECTION FAILED!");
        console.error("Code:", err.code);
        console.error("Message:", err.message);
    });
const upload = multer({ storage: multer.memoryStorage() });

// --- MIDDLEWARE ---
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

// --- AUTH ROUTES ---
// Add this helper function at the top of your file
const validatePhone = (phone) => /^(09|07)\d{8}$/.test(phone);



// --- AUTH ROUTES ---

app.post('/api/auth/register', async (req, res) => {
    const { name, phone } = req.body;
    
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

        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/auth/send-otp', async (req, res) => {
    const { name, phone } = req.body; // Expecting both now
    
    try {
        // 1. Check if user exists WITH matching Name AND Phone
        const [rows] = await db.query(
            "SELECT id FROM users WHERE User_name = ? AND phone_number = ?", 
            [name, phone]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({ error: "Credentials do not match our records." });
        }

        // 2. Generate and Update OTP
        const otp = Math.floor(100000 + Math.random() * 900000);
        const expiry = new Date(Date.now() + 5 * 60000);
        
        await db.query(
            "UPDATE users SET otp_code = ?, otp_expiry = ? WHERE phone_number = ?", 
            [otp, expiry, phone]
        );

        // 3. Return OTP (for your auto-fill feature)
        res.json({ success: true, otp: otp });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post('/api/auth/verify', async (req, res) => {
    const { phone, otp } = req.body;
    try {
        // 1. Fetch role along with id and name
        const [rows] = await db.query(
            "SELECT id, User_name, role FROM users WHERE phone_number = ? AND otp_code = ? AND otp_expiry > NOW()",
            [phone, otp]
        );
        
        if (rows.length === 0) return res.status(401).json({ error: "Invalid or Expired OTP" });
        
        const user = rows[0];
        
        // 2. Include role in the JWT token payload
        const token = jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '7d' });
        
        res.json({ 
            success: true, 
            token, 
            user: { 
                id: user.id, 
                name: user.User_name,
                role: user.role // CRITICAL for frontend redirection
            } 
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
// Selling

// const sharp = require('sharp'); // Make sure sharp is required in your file

// --- SELLER DASHBOARD ROUTES ---

// 1. Get products for a specific seller (Bulletproof Version)
// 1. GET SELLER PRODUCTS
app.get('/api/products/seller/:sellerId', authenticateToken, async (req, res) => {
    try {
        if (req.params.sellerId != req.user.id) {
            return res.status(403).json({ error: "Unauthorized access." });
        }

        // Added backticks to `condition` in case you SELECT specific columns later
        const [products] = await db.query("SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC", [req.params.sellerId]);
        
        if (products.length > 0) {
            const productIds = products.map(p => p.id);
            
            const [images] = await db.query("SELECT product_id, image_path FROM product_images WHERE product_id IN (?)", [productIds]);
            const [discounts] = await db.query("SELECT product_id, min_qty, max_qty, discount_percent FROM products_bulk_discounts WHERE product_id IN (?)", [productIds]);
            
            products.forEach(p => {
                p.gallery_images = images.filter(img => img.product_id === p.id).map(img => img.image_path);
                p.discounts = discounts.filter(d => d.product_id === p.id);
                // Ensure the frontend sees the correct condition value
                p.conditio = p.condition; 
            });
        }
        
        res.json({ success: true, products });
    } catch (err) {
        console.error("Fetch Products Error:", err);
        res.status(500).json({ error: "Database error: " + err.message });
    }
});

// 3. UPLOAD NEW PRODUCT
app.post('/api/products/upload', authenticateToken, upload.array('images', 5), async (req, res) => {
    const connection = await db.getConnection(); 
    try {
        await connection.beginTransaction();

        const { 
            name_en, name_am, description_en, description_am, 
            base_price, stock_qty, condition, category, is_active,
            bulk_discounts 
        } = req.body;
        
        const seller_id = req.user.id;
        const activeStatus = (is_active === '1' || is_active === 1) ? 1 : 0;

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

        // Insert into products (Note: column 'conditio' and 'category')
       // 2. Insert into products table
const [productResult] = await connection.query(
    `INSERT INTO products (
        name_en, name_am, description_en, description_am, 
        base_price, stock_qty, \`condition\`, category, 
        is_active, seller_id, main_image
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        name_en, name_am, description_en, description_am, 
        base_price, stock_qty, condition, category, 
        activeStatus, seller_id, mainImageStr
    ]
);

        const productId = productResult.insertId;

        // Insert into product_images
        if (imagePaths.length > 0) {
            const imageValues = imagePaths.map((path, index) => [productId, path, index]);
            await connection.query(
                `INSERT INTO product_images (product_id, image_path, sort_order) VALUES ?`,
                [imageValues]
            );
        }

        // Insert into products_bulk_discounts
        if (bulk_discounts) {
            const discounts = typeof bulk_discounts === 'string' ? JSON.parse(bulk_discounts) : bulk_discounts;
            if (discounts.length > 0) {
                const discountValues = discounts.map(d => [
                    productId, d.min_qty, d.max_qty || null, d.discount_percent
                ]);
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
        res.status(500).json({ error: err.message });
    } finally {
        connection.release();
    }
});

// 4. EDIT PRODUCT
app.put('/api/products/:id', authenticateToken, async (req, res) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const { 
            name_en, name_am, description_en, description_am, 
            base_price, stock_qty, condition, category, is_active,
            bulk_discounts
        } = req.body;
        
        const [product] = await connection.query("SELECT seller_id FROM products WHERE id = ?", [req.params.id]);
        if (product.length === 0) return res.status(404).json({ error: "Not found" });
        if (product[0].seller_id !== req.user.id) return res.status(403).json({ error: "Unauthorized" });
        
        const activeStatus = (is_active === '1' || is_active === 1) ? 1 : 0;

    // 1. Update main product details
await connection.query(
    `UPDATE products SET 
        name_en = ?, name_am = ?, description_en = ?, description_am = ?, 
        base_price = ?, stock_qty = ?, \`condition\` = ?, category = ?, 
        is_active = ? 
     WHERE id = ?`, [
        name_en, name_am, description_en, description_am, 
        base_price, stock_qty, condition, category, 
        activeStatus, req.params.id
    ]
);

        if (bulk_discounts) {
            const discounts = typeof bulk_discounts === 'string' ? JSON.parse(bulk_discounts) : bulk_discounts;
            await connection.query(`DELETE FROM product_bulk_discounts WHERE product_id = ?`, [req.params.id]);
            
            if (discounts.length > 0) {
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
        res.status(500).json({ error: err.message });
    } finally {
        connection.release();
    }
});

// 4. DELETE PRODUCT (Now checks the `product_images` table)
app.delete('/api/products/:id', authenticateToken, async (req, res) => {
    try {
        // 1. Verify ownership
        const [products] = await db.query("SELECT seller_id FROM products WHERE id = ?", [req.params.id]);
        if (products.length === 0) return res.status(404).json({ error: "Product not found" });
        if (products[0].seller_id !== req.user.id) return res.status(403).json({ error: "Unauthorized" });

        // 2. Get images from the new `product_images` table to delete physical files from the server
        const [images] = await db.query("SELECT image_path FROM product_images WHERE product_id = ?", [req.params.id]);
        
        try {
            images.forEach(img => {
                const fullPath = path.join(__dirname, 'public', img.image_path);
                if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
            });
        } catch (e) { console.error("File deletion failed:", e); }

        // 3. Delete the product. 
        // NOTE: Because your DB uses ON DELETE CASCADE, deleting from `products` 
        // will automatically delete the related rows in `product_images` and `product_bulk_discounts`.
        await db.query("DELETE FROM products WHERE id = ?", [req.params.id]);
        
        res.json({ success: true, message: "Product, images, and discounts deleted." });
    } catch (err) {
        console.error("Delete Error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/products', async (req, res) => {
    try {
        // 1. Fetch main product details
        const [products] = await db.query(`
            SELECT p.*, u.role AS seller_role 
            FROM products p 
            JOIN users u ON p.seller_id = u.id 
            WHERE p.is_active = 1 
            ORDER BY p.id DESC
        `);

        if (products.length > 0) {
            const productIds = products.map(p => p.id);
            
            // 2. Fetch images
            const [images] = await db.query(
                "SELECT product_id, image_path FROM product_images WHERE product_id IN (?)", 
                [productIds]
            );
            
            // 3. Fetch discounts safely
            let discounts = [];
            try {
                // Note: Ensure table name is correct (products_bulk_discounts or product_bulk_discounts)
                const [discountRows] = await db.query(
                    "SELECT product_id, min_qty, max_qty, discount_percent FROM products_bulk_discounts WHERE product_id IN (?)", 
                    [productIds]
                );
                discounts = discountRows;
            } catch (tableErr) {
                console.warn("Discounts table issue:", tableErr.message);
            }
            
            // 4. Map everything together in Node.js
            products.forEach(p => {
                p.gallery_images = images
                    .filter(img => img.product_id === p.id)
                    .map(img => img.image_path);
                
                p.discounts = discounts.filter(d => d.product_id === p.id);
            });
        }

        res.json(products);
    } catch (err) {
        console.error("Storefront Fetch Error:", err);
        res.status(500).json({ error: "Database error: " + err.message });
    }
});

// Get orders for a specific for admins
// 1. Authentication Middleware (Ensure this is ABOVE your route)

app.get('/api/seller/customers', authenticateToken, async (req, res) => {
    try {
        const sellerId = req.user.id; 

       const sql = `
    SELECT 
        u.id, 
        u.User_name, 
        a.phone_number AS phone_number,
        COUNT(o.id) AS total_orders,
        SUM(o.total_amount) AS total_spent,
        MAX(o.created_at) AS last_order_date
    FROM users u
    JOIN orders o ON u.id = o.user_id
    JOIN addresses a ON o.address_id = a.id
    JOIN order_items oi ON o.id = oi.order_id
    JOIN products p ON oi.product_id = p.id
    WHERE p.seller_id = ?
    GROUP BY u.id
    ORDER BY last_order_date DESC
`;
        const [customers] = await db.execute(sql, [sellerId]);
        res.json(customers || []);
    } catch (err) {
        console.error("Database Error:", err);
        res.status(500).json({ error: "Server error" });
    }
});
//seller customer info
app.get('/api/seller/orders-workflow', authenticateToken, async (req, res) => {
    // req.user.id is the ID of the logged-in customer/seller
    const loggedInUserId = req.user.id; 

    const query = `
        SELECT 
            o.id AS order_id, 
            o.payment_status, /* CHANGED: Replaced o.status with o.payment_status */
            o.created_at, 
            o.total_amount, 
          
            u.User_name, 
            u.phone_number,
            (SELECT GROUP_CONCAT(p.name_en SEPARATOR ', ') 
             FROM order_items oi 
             JOIN products p ON oi.product_id = p.id 
             WHERE oi.order_id = o.id AND p.seller_id = ?) AS products_list
        FROM orders o
        JOIN users u ON o.user_id = u.id
        WHERE EXISTS (
            SELECT 1 FROM order_items oi 
            JOIN products p ON oi.product_id = p.id 
            WHERE oi.order_id = o.id AND p.seller_id = ?
        )
        ORDER BY o.created_at DESC
    `;

    try {
        // We pass the logged-in ID twice for the two "?" placeholders
        const [orders] = await db.execute(query,[loggedInUserId, loggedInUserId]);
        res.json(orders);
    } catch (err) {
        console.error("Database Error:", err);
        res.status(500).json({ error: "Failed to fetch orders." });
    }
});
// 1. Get Cart (Updated to JOIN with products for UI display)
// Ensure 'u.role' is being fetched as 'seller_role'
app.get('/api/cart', authenticateToken, async (req, res) => {
    try {
        // Combined into ONE single, powerful query
        const [items] = await db.execute(`
            SELECT 
                c.id AS cart_id, 
                c.quantity, 
                p.name_en, 
                p.base_price, 
                p.main_image, 
                u.role AS seller_role 
            FROM cart_items c 
            JOIN products p ON c.product_id = p.id 
            JOIN users u ON p.seller_id = u.id 
            WHERE c.user_id = ?
        `, [req.user.id]);
        
        res.json(items);
    } catch (err) {
        console.error("Cart fetch error:", err);
        res.status(500).json({ error: "Failed to fetch cart" });
    }
});

// 2. Add to Cart (Kept your logic, but added ON DUPLICATE KEY for cleaner updates)
app.post('/api/cart/add', authenticateToken, async (req, res) => {
    const { product_id, quantity } = req.body;
    try {
        const [product] = await db.execute('SELECT seller_id FROM products WHERE id = ?', [product_id]);
        if (product[0].seller_id === req.user.id) {
            return res.status(403).json({ error: "You cannot buy your own product." });
        }

        await db.execute(
            `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?) 
             ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`, 
            [req.user.id, product_id, quantity]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

// 3. Update Quantity (NEW: For the + and - buttons)
app.put('/api/cart/update', authenticateToken, async (req, res) => {
    const { cart_item_id, new_quantity } = req.body;
    try {
        await db.execute(
            'UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?', 
            [new_quantity, cart_item_id, req.user.id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Update failed" });
    }
});

// 4. Remove from Cart
app.delete('/api/cart/:id', authenticateToken, async (req, res) => {
    try {
        await db.execute('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Delete failed" });
    }
});
// Get all addresses for the logged-in user
app.get('/api/user/addresses', authenticateToken, async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM addresses WHERE user_id = ?', [req.user.id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch addresses" });
    }
});
app.post('/api/user/addresses', authenticateToken, async (req, res) => {
    const { 
        label, full_name, phone_number, city, 
        subcity_region, specific_address, postal_code, 
        landmark, is_default 
    } = req.body;

    try {
        // If this is set to default, we should unset other defaults for this user first
        if (is_default) {
            await db.execute('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
        }

        await db.execute(
            `INSERT INTO addresses 
            (user_id, label, full_name, phone_number, city, subcity_region, specific_address, postal_code, landmark, is_default) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [req.user.id, label, full_name, phone_number, city, subcity_region, specific_address, postal_code, landmark, is_default ? 1 : 0]
        );
        
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Database insertion failed" });
    }
});

// Checkout (The Buy Transaction)
app.post('/api/orders/checkout', authenticateToken, async (req, res) => {
    const { address_id, selected_cart_ids } = req.body; // Getting IDs from the checkbox selection
    
    // Safety check: ensure something was actually selected
    if (!selected_cart_ids || selected_cart_ids.length === 0) {
        return res.status(400).json({ error: "No items selected for purchase." });
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // 1. Fetch ONLY the selected items
        // We use .join(',') to turn [1, 5, 8] into "1,5,8" for the SQL IN clause
        const [items] = await conn.execute(
            `SELECT c.*, p.base_price FROM cart_items c 
             JOIN products p ON c.product_id = p.id 
             WHERE c.id IN (${selected_cart_ids.join(',')}) AND c.user_id = ?`, 
            [req.user.id]
        );

        if (items.length === 0) throw new Error("Selected items not found");

        // 2. Calculate total based ONLY on selected items
        const total = items.reduce((sum, i) => sum + (i.base_price * i.quantity), 0);

        // 3. Create the Order
        const [order] = await conn.execute(
            'INSERT INTO orders (user_id, address_id, total_amount, status) VALUES (?, ?, ?, ?)', 
            [req.user.id, address_id, total, 'Pending']
        );

        // 4. Move ONLY selected items to order_items
        for (const i of items) {
            await conn.execute(
                'INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)', 
                [order.insertId, i.product_id, i.quantity, i.base_price]
            );
        }

        // 5. Delete ONLY the selected items from the cart
        await conn.execute(
            `DELETE FROM cart_items WHERE id IN (${selected_cart_ids.join(',')}) AND user_id = ?`, 
            [req.user.id]
        );

        await conn.commit();
        res.json({ success: true, orderId: order.insertId });

    } catch (err) {
        await conn.rollback();
        console.error(err);
        res.status(500).json({ error: "Checkout failed: " + err.message });
    } finally {
        conn.release();
    }
});
// Order History for Account Page
app.get('/api/user/orders', authenticateToken, async (req, res) => {
    try {
        const [orders] = await db.execute(`
            SELECT o.*, a.city, a.label AS address_name 
            FROM orders o 
            JOIN addresses a ON o.address_id = a.id 
            WHERE o.user_id = ? ORDER BY o.created_at DESC`, [req.user.id]);
        res.json(orders);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch history" });
    }
});
// 1. Add to Whitelist
app.post('/api/wishlist/add', authenticateToken, async (req, res) => {
    const { product_id } = req.body;
    try {
        // 'INSERT IGNORE' prevents errors if the user already has the item in their list
        await db.execute(
            'INSERT IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)',
            [req.user.id, product_id]
        );
        res.json({ success: true, message: "Added to whitelist" });
    } catch (err) {
        res.status(500).json({ error: "Failed to add to whitelist" });
    }
});

// 2. Get User's Whitelist (with product details)
app.get('/api/wishlist', authenticateToken, async (req, res) => {
    try {
        const [items] = await db.execute(`
            SELECT w.id AS wishlist_id, p.id AS product_id, p.name_en, p.base_price, p.main_image 
            FROM wishlist w
            JOIN products p ON w.product_id = p.id
            WHERE w.user_id = ? ORDER BY w.created_at DESC`, [req.user.id]);
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch whitelist" });
    }
});

// 3. Remove from Whitelist
app.delete('/api/wishlist/:id', authenticateToken, async (req, res) => {
    try {
        await db.execute('DELETE FROM wishlist WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Delete failed" });
    }
});
app.get('/api/wishlist/count', authenticateToken, async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT COUNT(*) as count FROM wishlist WHERE user_id = ?', [req.user.id]);
        res.json({ count: rows[0].count });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
app.patch('/api/orders/:id/cancel', authenticateToken, async (req, res) => {
    try {
        // Fetch the order and its creation time
        const [orders] = await db.execute(
            'SELECT created_at, status FROM orders WHERE id = ? AND user_id = ?', 
            [req.params.id, req.user.id]
        );

        if (orders.length === 0) return res.status(404).json({ error: "Order not found" });

        const order = orders[0];
        const currentTime = new Date();
        const orderTime = new Date(order.created_at);
        
        // Calculate difference in minutes
        const diffInMinutes = (currentTime - orderTime) / 1000 / 60;

        if (diffInMinutes > 5) {
            return res.status(403).json({ error: "Cancellation window (5 mins) has expired." });
        }

        if (order.status !== 'Pending') {
            return res.status(400).json({ error: "Only pending orders can be cancelled." });
        }

        await db.execute('UPDATE orders SET status = "Cancelled" WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// 1. Initialize the middleware

// 2. The Route
// Ensure 'verifyToken' is the middleware that provides req.user.id
app.post('/api/orders/:id/submit-proof', authenticateToken, upload.single('screenshot'), async (req, res) => {
    const orderId = req.params.id;
    const refNumber = req.body.reference;
    
    if (!req.file) return res.status(400).json({ error: "File missing" });

    try {
        const filename = `proof_${orderId}_${Date.now()}.webp`;
        const filepath = path.join(__dirname, 'public/uploads', filename);

        await sharp(req.file.buffer).resize(800).webp().toFile(filepath);
        const dbPath = `/uploads/${filename}`;

        // Added payment_status update
        await db.query(
            `UPDATE orders SET 
             payment_reference = ?, 
             proof_image = ?, 
             status = 'Processing', 
             payment_status = 'Pending Verification' 
             WHERE id = ? AND user_id = ?`,
            [refNumber, dbPath, orderId, req.user.id]
        );

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Database error." });
    }
});
// Get ALL orders for Admin view
/*app.get('/api/admin/orders', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [orders] = await db.execute(`
            SELECT o.*, u.User_name, u.phone_number, a.city a.subcity_region
            FROM orders o 
            JOIN users u ON o.user_id = u.id 
            JOIN addresses a ON o.address_id = a.id 
            ORDER BY o.created_at DESC`
        );
        res.json(orders);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch all orders" });
    }
});
*/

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
                a.landmark
                
            FROM orders o 
            JOIN users u ON o.user_id = u.id 
            JOIN addresses a ON o.address_id = a.id 
            ORDER BY o.created_at DESC`
        );
        res.json(orders);
    } catch (err) {
        console.error("Database Error:", err);
        res.status(500).json({ error: "Server error" });
    }
});


// Approve or Reject Payment Logic
// Get ALL orders for Admin view

// In server.js - Use this query to get the customer's specific delivery info

// Approve or Reject Payment Logic

app.patch('/api/admin/orders/:id/verify', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { action } = req.body; // 'approve' or 'reject'

    try {
        // 1. Security Check
        if (req.user.role !== 'admin') {
            return res.status(403).json({ success: false, error: "Unauthorized access." });
        }

        // 2. Map Action to Table Status
        let newPaymentStatus, newOrderStatus;

        if (action === 'approve') {
            newPaymentStatus = 'Paid';
            newOrderStatus = 'Approved';
        } else if (action === 'reject') {
            newPaymentStatus = 'unpaid';
            newOrderStatus = 'Cancelled';
        } else {
            return res.status(400).json({ success: false, error: "Invalid action." });
        }

        // 3. Update Database (Updating BOTH fields)
        const [result] = await db.execute(
            "UPDATE orders SET payment_status = ?, status = ? WHERE id = ?",[newPaymentStatus, newOrderStatus, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: "Order not found." });
        }

        // 4. Return standard success object
        res.json({ success: true, message: `Order updated. Status: ${newOrderStatus}` });

    } catch (err) {
        console.error("Backend Verify Error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});
// 1. Fetch all users for Admin Dashboard
app.get('/api/admin/users', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: "Unauthorized access." });
        }
        
        const [users] = await db.execute(`
            SELECT id, User_name, phone_number, role, status, suspended_until, suspend_reason 
            FROM users 
            ORDER BY role, created_at DESC
        `);
        res.json(users);
    } catch (err) {
        console.error("Fetch Users Error:", err);
        res.status(500).json({ error: "Failed to fetch users." });
    }
});



// 3. Reactivate a User

/*
app.post('/api/orders/:id/submit-proof', authenticateToken, upload.single('screenshot'), async (req, res) => {
    const orderId = req.params.id;
    const refNumber = req.body.reference;
    
    if (!req.file) return res.status(400).json({ error: "File missing" });

    try {
        const filename = `proof_${Date.now()}.webp`;
        const filepath = path.join(__dirname, 'public/uploads', filename);

        // Process image
        await sharp(req.file.buffer)
            .resize(800)
            .webp()
            .toFile(filepath);

        const dbPath = `/uploads/${filename}`;

        // Update the orders table with the new columns
        const [result] = await db.query(
            "UPDATE orders SET payment_reference = ?, proof_image = ?, status = 'Processing' WHERE id = ? AND user_id = ?",
            [refNumber, dbPath, orderId, req.user.id]
        );

        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Database error. Did you run the ALTER TABLE command?" });
    }
});*/

// ... (Rest of your server.listen) ...
// --- start server ---

app.listen(PORT, () => console.log(`🚀 Server: http://localhost:${PORT}`));