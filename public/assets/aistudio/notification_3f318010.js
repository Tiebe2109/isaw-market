// ═══════════════════════════════════════════════════════════════════════════
//  notification.js — EthioMarket Delivery Notification System
//  Handles: Nodemailer (email) + Telegram Bot alerts for agents & buyers
//
//  HOW TO SET UP TELEGRAM BOT (step-by-step):
//  ────────────────────────────────────────────────────────────────────────
//  STEP 1: Open Telegram and search for @BotFather
//  STEP 2: Send /newbot  → give it a name (e.g. "EthioMarket Delivery")
//          and a username ending in "bot" (e.g. "ethiomarket_delivery_bot")
//  STEP 3: BotFather gives you a TOKEN — copy it to .env as TELEGRAM_BOT_TOKEN
//
//  STEP 4: To get an agent's chat_id so you can message them:
//    a) Agent opens your bot and sends /start
//    b) Your bot receives this message. To capture it, run this once:
//       GET https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates
//       Look for "chat": { "id": 123456789 }  ← that number is their chat_id
//    c) Store that chat_id in users.telegram_chat_id in your DB
//
//  STEP 5: Add to your DB:
//    ALTER TABLE users ADD COLUMN email VARCHAR(255) NULL;
//    ALTER TABLE users ADD COLUMN telegram_chat_id VARCHAR(100) NULL;
//
//  ── .env additions needed ────────────────────────────────────────────────
//  TELEGRAM_BOT_TOKEN=7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxx
//  MAIL_HOST=smtp.gmail.com
//  MAIL_PORT=587
//  MAIL_USER=your@gmail.com
//  MAIL_PASS=your_app_password        ← Gmail: Settings→Security→App Passwords
//  MAIL_FROM="EthioMarket" <your@gmail.com>
// ═══════════════════════════════════════════════════════════════════════════

const nodemailer = require('nodemailer');

// ── Nodemailer transporter ─────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// ── Telegram helper ────────────────────────────────────────────────────────
async function sendTelegram(chatId, text) {
    if (!chatId || !process.env.TELEGRAM_BOT_TOKEN) return;
    try {
        const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`;
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id:    chatId,
                text:       text,
                parse_mode: 'HTML',
            }),
        });
        const data = await res.json();
        if (!data.ok) console.warn('Telegram send failed:', data.description);
    } catch (err) {
        console.warn('Telegram error (non-fatal):', err.message);
    }
}

// ── Email helper ───────────────────────────────────────────────────────────
async function sendEmail(to, subject, html) {
    if (!to || !process.env.MAIL_USER) return;
    try {
        await transporter.sendMail({
            from:    process.env.MAIL_FROM || `"EthioMarket" <${process.env.MAIL_USER}>`,
            to,
            subject,
            html,
        });
    } catch (err) {
        console.warn('Email error (non-fatal):', err.message);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
//  AGENT NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Notify agent of a new delivery assignment
 * @param {Object} agent  - { name, email, telegram_chat_id }
 * @param {Object} info   - { order_id, product_name, buyer_name, buyer_phone, city, subcity, address, delivery_fee }
 */
async function notifyAgentAssigned(agent, info) {
    const subject = `🚚 New Delivery Assigned — Order #${info.order_id}`;

    const tgText =
        `🚚 <b>New Delivery Assigned!</b>\n\n` +
        `📦 Order: <b>#${info.order_id}</b>\n` +
        `🛍 Product: ${info.product_name}\n` +
        `👤 Buyer: ${info.buyer_name}\n` +
        `📞 Buyer Phone: <code>${info.buyer_phone}</code>\n` +
        `📍 Deliver to: ${info.city}${info.subcity ? ', ' + info.subcity : ''}\n` +
        `🏠 Address: ${info.address || 'See dashboard'}\n` +
        `💰 Your Fee: <b>${info.delivery_fee} ETB</b>\n\n` +
        `Open your agent dashboard to confirm pickup.`;

    const emailHtml = `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;border:1px solid #e0e0e0;border-radius:10px;overflow:hidden;">
            <div style="background:#1a1d20;padding:20px 24px;">
                <h2 style="color:#fff;margin:0;">🚚 New Delivery — EthioMarket</h2>
            </div>
            <div style="padding:24px;">
                <p>Hi <strong>${agent.name}</strong>,</p>
                <p>You have been assigned a new delivery. Here are the details:</p>
                <table style="width:100%;border-collapse:collapse;font-size:14px;">
                    <tr><td style="padding:8px 0;color:#888;">Order</td><td><strong>#${info.order_id}</strong></td></tr>
                    <tr><td style="padding:8px 0;color:#888;">Product</td><td>${info.product_name}</td></tr>
                    <tr><td style="padding:8px 0;color:#888;">Buyer</td><td>${info.buyer_name}</td></tr>
                    <tr><td style="padding:8px 0;color:#888;">Buyer Phone</td><td><strong>${info.buyer_phone}</strong></td></tr>
                    <tr><td style="padding:8px 0;color:#888;">Delivery City</td><td>${info.city}${info.subcity ? ', ' + info.subcity : ''}</td></tr>
                    <tr><td style="padding:8px 0;color:#888;">Address</td><td>${info.address || 'See dashboard'}</td></tr>
                    <tr><td style="padding:8px 0;color:#888;">Your Fee</td><td><strong style="color:#28a745;">${info.delivery_fee} ETB</strong></td></tr>
                </table>
                <p style="margin-top:20px;">Log in to your agent dashboard to mark the delivery as picked up when you collect it.</p>
            </div>
            <div style="background:#f8f9fa;padding:14px 24px;font-size:12px;color:#888;text-align:center;">
                EthioMarket Delivery Network — Do not reply to this email.
            </div>
        </div>`;

    await Promise.allSettled([
        sendTelegram(agent.telegram_chat_id, tgText),
        sendEmail(agent.email, subject, emailHtml),
    ]);
}

/**
 * Notify agent of a reassignment (they were given a delivery that was previously someone else's)
 */
async function notifyAgentReassigned(agent, info) {
    const tgText =
        `🔄 <b>Delivery Reassigned to You</b>\n\n` +
        `📦 Order: <b>#${info.order_id}</b>\n` +
        `🛍 Product: ${info.product_name}\n` +
        `👤 Buyer: ${info.buyer_name} — <code>${info.buyer_phone}</code>\n` +
        `📍 ${info.city}${info.subcity ? ', ' + info.subcity : ''}\n` +
        `💰 Fee: <b>${info.delivery_fee} ETB</b>\n\n` +
        `Status reset to <b>Assigned</b>. Please pick up as soon as possible.`;

    await Promise.allSettled([
        sendTelegram(agent.telegram_chat_id, tgText),
        sendEmail(agent.email, `🔄 Delivery Reassigned — Order #${info.order_id}`, `
            <p>Hi ${agent.name}, a delivery has been reassigned to you.</p>
            <p>Order #${info.order_id} — ${info.product_name}<br>
            Deliver to: ${info.city}, ${info.buyer_name} (${info.buyer_phone})<br>
            Fee: ${info.delivery_fee} ETB</p>`),
    ]);
}

/**
 * Notify old agent that a delivery was taken away from them
 */
async function notifyAgentDeassigned(agent, info) {
    const tgText =
        `ℹ️ <b>Delivery Removed from Your Queue</b>\n\n` +
        `Order <b>#${info.order_id}</b> (${info.product_name}) has been reassigned to another agent by admin.\n` +
        `No action needed from you.`;

    await Promise.allSettled([
        sendTelegram(agent.telegram_chat_id, tgText),
        sendEmail(agent.email, `ℹ️ Delivery #${info.order_id} Reassigned`, `
            <p>Hi ${agent.name}, order #${info.order_id} has been reassigned to another agent. No action needed.</p>`),
    ]);
}

/**
 * Remind agent they have a stale delivery (assigned but not picked up in 24h)
 */
async function notifyAgentStaleDelivery(agent, info) {
    const tgText =
        `⏰ <b>Delivery Reminder</b>\n\n` +
        `Order <b>#${info.order_id}</b> was assigned to you ${info.hours_ago}h ago but has not been picked up.\n\n` +
        `Please pick it up or contact admin if there is an issue.`;

    await Promise.allSettled([
        sendTelegram(agent.telegram_chat_id, tgText),
        sendEmail(agent.email, `⏰ Reminder: Pending Pickup — Order #${info.order_id}`, `
            <p>Hi ${agent.name}, order #${info.order_id} has been waiting ${info.hours_ago} hours for pickup. Please action it or notify admin.</p>`),
    ]);
}

// ═══════════════════════════════════════════════════════════════════════════
//  BUYER NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Notify buyer their order was confirmed and is being prepared
 */
async function notifyBuyerOrderApproved(buyer, info) {
    const tgText =
        `✅ <b>Order Confirmed!</b>\n\n` +
        `Your order <b>#${info.order_id}</b> has been approved and is being prepared.\n` +
        `🛍 Items: ${info.products_summary}\n` +
        `💰 Total: <b>${info.total} ETB</b>\n\n` +
        `You will be notified when it is out for delivery.`;

    await Promise.allSettled([
        sendTelegram(buyer.telegram_chat_id, tgText),
        sendEmail(buyer.email, `✅ Order #${info.order_id} Confirmed — EthioMarket`, `
            <p>Hi ${buyer.name}, your order has been approved!</p>
            <p>Order: #${info.order_id}<br>Items: ${info.products_summary}<br>Total: ${info.total} ETB</p>
            <p>We'll notify you when it's on the way.</p>`),
    ]);
}

/**
 * Notify buyer their item is out for delivery
 */
async function notifyBuyerOutForDelivery(buyer, info) {
    const tgText =
        `🛵 <b>Your order is on the way!</b>\n\n` +
        `Order <b>#${info.order_id}</b> — ${info.product_name}\n` +
        `Agent: <b>${info.agent_name}</b> — <code>${info.agent_phone}</code>\n\n` +
        `Please be ready to receive your item and provide your <b>secret confirmation code</b> from the app.`;

    await Promise.allSettled([
        sendTelegram(buyer.telegram_chat_id, tgText),
        sendEmail(buyer.email, `🛵 Your Order is On The Way — #${info.order_id}`, `
            <p>Hi ${buyer.name}, your item is out for delivery!</p>
            <p>Product: ${info.product_name}<br>
            Agent: ${info.agent_name} (${info.agent_phone})</p>
            <p>When the agent arrives, open the EthioMarket app and provide your <strong>secret confirmation code</strong>.</p>`),
    ]);
}

/**
 * Notify buyer their delivery is confirmed complete
 */
async function notifyBuyerDelivered(buyer, info) {
    const tgText =
        `🎉 <b>Delivery Complete!</b>\n\n` +
        `Order <b>#${info.order_id}</b> has been delivered successfully.\n` +
        `Thank you for shopping on EthioMarket!`;

    await Promise.allSettled([
        sendTelegram(buyer.telegram_chat_id, tgText),
        sendEmail(buyer.email, `🎉 Order #${info.order_id} Delivered — EthioMarket`, `
            <p>Hi ${buyer.name}, your order has been delivered. Thank you for shopping with EthioMarket!</p>`),
    ]);
}

// ═══════════════════════════════════════════════════════════════════════════
//  ADMIN ALERT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Alert admin that a delivery has been stale for too long with no agent
 */
async function notifyAdminUnassignedDelivery(info) {
    const adminChatId = process.env.ADMIN_TELEGRAM_CHAT_ID;
    if (!adminChatId) return;
    const tgText =
        `🚨 <b>Unassigned Delivery Alert</b>\n\n` +
        `Order <b>#${info.order_id}</b> (${info.product_name}) has had no agent assigned for ${info.hours_ago}h.\n` +
        `Buyer: ${info.buyer_name}\n` +
        `Please assign an agent in the admin dashboard.`;
    await sendTelegram(adminChatId, tgText);
}

module.exports = {
    notifyAgentAssigned,
    notifyAgentReassigned,
    notifyAgentDeassigned,
    notifyAgentStaleDelivery,
    notifyBuyerOrderApproved,
    notifyBuyerOutForDelivery,
    notifyBuyerDelivered,
    notifyAdminUnassignedDelivery,
};