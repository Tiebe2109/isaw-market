/**
 * server.js - Unified Backend for Ethiopia E-commerce
 * Handles: Database, Auth (OTP), and Product Management (WebP Optimization)
 */

const express = require('express');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const cors = require('cors');

// Initialize dotenv strictly once
require('dotenv').config();

// 1. INITIALIZE APP BEFORE USING IT
const app = express();
const PORT = process.env.PORT || 3000;

// 2. MIDDLEWARE
app.use(express.json()); // Parses incoming JSON requests
app.use(cors());         // Allows your frontend to talk to this backend
app.use('/uploads', express.static('public/uploads')); // Serves images to the browser

// 3. DATABASE CONNECTION
// We keep this directly in server.js as you requested for a single-file controller.
const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '', // Replace with your MySQL password
    database: 'ecommerce',
    waitForConnections: true,
    connectionLimit: 10
});

// Test Database Connection (Optional but helpful)
db.getConnection()
    .then(() => console.log('✅ Database connected successfully!'))
    .catch((err) => console.error('❌ Database connection failed:', err.message));


// 4. MULTI-IMAGE UPLOAD CONFIG (Memory Storage for Sharp processing)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// --- ROUTES ---

// Test Route
app.get('/', (req, res) => {
    res.send('API is running securely...');
});

// --- AUTHENTICATION ROUTES (OTP) ---

// Request OTP
app.post('/api/auth/send-otp', async (req, res) => {
    const { phone } = req.body;
    const otp = Math.floor(100000 + Math.random() * 900000);
    const expiry = new Date(Date.now() + 5 * 60000); // 5 min expiry

    try {
        await db.query(
            `INSERT INTO users (phone_number, otp_code, otp_expiry) 
             VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE otp_code = ?, otp_expiry = ?`,
            [phone, otp, expiry, otp, expiry]
        );
        console.log(`[SMS] Sending OTP ${otp} to ${phone}`); // Replace with actual SMS API
        res.json({ success: true, message: "OTP Sent" });
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// Verify OTP & Login
app.post('/api/auth/verify', async (req, res) => {
    const { phone, otp } = req.body;
    try {
        const [rows] = await db.query(
            "SELECT * FROM users WHERE phone_number = ? AND otp_code = ? AND otp_expiry > NOW()",
            [phone, otp]
        );
        if (rows.length === 0) return res.status(401).json({ message: "Invalid or Expired OTP" });

        const token = jwt.sign({ id: rows[0].id, role: rows[0].role }, 'YOUR_SECRET_KEY', { expiresIn: '7d' });
        res.json({ success: true, token, user: rows[0] });
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// --- PRODUCT MANAGEMENT ROUTES ---

// Upload Product with WebP Optimization
app.post('/api/products/upload', upload.array('images', 5), async (req, res) => {
    const { seller_id, name_en, name_am, price, stock, category } = req.body;

    try {
        // Insert Product
        const [result] = await db.query(
            "INSERT INTO products (seller_id, name_en, name_am, base_price, stock_qty, category) VALUES (?, ?, ?, ?, ?, ?)",
            [seller_id, name_en, name_am, price, stock, category]
        );
        const productId = result.insertId;

        // Process Images to WebP (Optimized for 3G networks)
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                const fileName = `prod-${productId}-${Date.now()}.webp`;
                const filePath = path.join(__dirname, 'public/uploads', fileName);

                await sharp(file.buffer)
                    .resize(800, 800, { fit: 'inside' })
                    .webp({ quality: 80 })
                    .toFile(filePath);

                await db.query("INSERT INTO product_images (product_id, image_url) VALUES (?, ?)", [productId, `/uploads/${fileName}`]);
            }
        }

        res.status(201).json({ success: true, message: "Product Live!" });
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// --- 5. START SERVER (Strictly called once) ---
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📂 Static uploads at: http://localhost:${PORT}/uploads`);
});