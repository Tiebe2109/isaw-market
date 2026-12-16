// ═══════════════════════════════════════════════════════════════════════════
//  server_delivery_patch.js
//
//  This file contains ONLY the updated/new delivery-related sections.
//  Replace the corresponding sections in your existing server.js with these.
//
//  Changes from original:
//  1. Auto-assign agent — now filters online/active/region-matched agents
//  2. Notifications sent on assign, reassign, approve, on_the_way
//  3. COD orders now auto-approve and enter the assignment queue
//  4. Delivery fee estimate endpoint for cart preview
//  5. Stale delivery cron job (requires: npm install node-cron)
//  6. checkOrderCompletion fixed — only marks complete when all = 'delivered'
//  7. notifyOldAgent when reassigned
//
//  npm install nodemailer node-cron
// ═══════════════════════════════════════════════════════════════════════════

// ── Add these requires at the top of server.js ────────────────────────────
const cron    = require('node-cron');
const notify  = require('./notification');   // the file above

// ══════════════════════════════════════════════════════════════════════════
//  HELPER: Fixed checkOrderCompletion
//  Replace the existing function with this one.
//  Now only completes when ALL items are 'delivered' (not just 'shipped').
// ══════════════════════════════════════════════════════════════════════════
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
        // Some seller-shipped, some platform-delivered — partial completion
        await conn.execute(`UPDATE orders SET status = 'partially_complete' WHERE id = ?`, [orderId]);
    }
}

// ══════════════════════════════════════════════════════════════════════════
//  HELPER: Smart agent auto-assign
//  Filters: active + online + region match. Returns null if none available.
// ══════════════════════════════════════════════════════════════════════════
async function autoAssignAgent(conn, deliveryRegion) {
    // Try region-matched online agents first
    const [[agentRow]] = await conn.execute(
        `SELECT u.id, u.User_name, u.email, u.telegram_chat_id
         FROM users u
         LEFT JOIN deliveries d ON d.agent_id = u.id
           AND d.status NOT IN ('delivered','cancelled')
         WHERE u.role = 'agent'
           AND u.status = 'active'
           AND u.is_online = 1
           AND (
             u.region = ?
             OR u.region IS NULL
             OR u.region = ''
           )
         GROUP BY u.id
         ORDER BY COUNT(d.id) ASC
         LIMIT 1`,
        [deliveryRegion]
    );
    if (agentRow) return agentRow;

    // Fallback: any active online agent regardless of region
    const [[fallback]] = await conn.execute(
        `SELECT u.id, u.User_name, u.email, u.telegram_chat_id
         FROM users u
         LEFT JOIN deliveries d ON d.agent_id = u.id
           AND d.status NOT IN ('delivered','cancelled')
         WHERE u.role = 'agent'
           AND u.status = 'active'
           AND u.is_online = 1
         GROUP BY u.id
         ORDER BY COUNT(d.id) ASC
         LIMIT 1`
    );
    return fallback || null;  // null = no agents available, go to unassigned queue
}

// ══════════════════════════════════════════════════════════════════════════
//  REPLACE: POST /api/orders/place
//  Full order placement with delivery logic + notifications + COD support
// ══════════════════════════════════════════════════════════════════════════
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

        // ── Get delivery address ──────────────────────────────────────────
        const [[address]] = await conn.execute(
            `SELECT city, subcity_region, specific_address, woreda FROM addresses WHERE id = ? AND user_id = ?`,
            [address_id, req.user.id]
        );
        if (!address) throw new Error('Address not found.');
        const deliveryRegion = address.city === 'Addis Ababa' ? 'INSIDE_ADDIS' : 'OUTSIDE_ADDIS';

        // ── Get buyer info (for notifications) ───────────────────────────
        const [[buyer]] = await conn.execute(
            `SELECT User_name, email, telegram_chat_id FROM users WHERE id = ?`, [req.user.id]
        );

        // ── Get cart items ────────────────────────────────────────────────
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

        // ── Calculate totals ──────────────────────────────────────────────
        const itemsTotal   = cartItems.reduce((s, i) => s + i.base_price * i.quantity, 0);
        const deliveryFees = cartItems.reduce((s, i) => s + calcDeliveryFee(i, address), 0);
        const grandTotal   = itemsTotal + deliveryFees;

        // ── Payment + order status ────────────────────────────────────────
        const isCOD           = !payment_method || payment_method === 'COD';
        const initPayStatus   = isCOD ? 'COD' : 'Unpaid';
        // COD orders skip payment verification — go straight to 'Approved'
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
            // COD platform items start as 'assigned', not 'waiting_seller_shipment'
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
                // ── Smart agent selection ─────────────────────────────────
                const agent = await autoAssignAgent(conn, deliveryRegion);

                await conn.execute(
                    `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status)
                     VALUES (?, ?, ?, ?)`,
                    [orderItemId, agent ? agent.id : null, fee, agent ? 'assigned' : 'unassigned']
                );

                if (!agent) {
                    // No agent available — leave in unassigned queue, alert admin
                    await conn.execute(
                        `UPDATE order_items SET item_status = 'unassigned' WHERE id = ?`, [orderItemId]
                    );
                    if (process.env.ADMIN_TELEGRAM_CHAT_ID) {
                        notify.sendToAgent(null, process.env.ADMIN_TELEGRAM_CHAT_ID,
                            `🚨 No agent available for Order #${orderId} (${item.name_en}). Buyer: ${buyer.User_name}. Assign manually in admin dashboard.`
                        ).catch(() => {});
                    }
                } else {
                    // Notify the assigned agent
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

        // ── Notify buyer order is confirmed (COD) or pending payment ─────
        if (isCOD) {
            if (buyer.email) {
            notify.sendEmail(
                buyer.email,
                `✅ Order #${orderId} Confirmed — EthioMarket`,
                `<p>Hi <strong>${buyer.User_name}</strong>, your COD order has been confirmed!</p>
                 <p>Items: ${productsSummary}<br>Total: <strong>${grandTotal} ETB</strong></p>
                 <p>Your delivery agent will contact you soon.</p>`
            ).catch(() => {});
        }
        }

        await conn.commit();
        res.json({ success: true, orderId, deliveryRegion, grandTotal, deliveryFees, itemsTotal });
    } catch (err) {
        await conn.rollback();
        console.error('Order Place Error:', err);
        res.status(500).json({ error: 'Order failed: ' + err.message });
    } finally {
        conn.release();
    }
});

// ══════════════════════════════════════════════════════════════════════════
//  REPLACE: POST /api/admin/deliveries/assign
//  Now sends notification to agent after manual assignment
// ══════════════════════════════════════════════════════════════════════════
app.post('/api/admin/deliveries/assign', authenticateToken, isAdmin, async (req, res) => {
    const { order_item_id, agent_id } = req.body;
    if (!order_item_id || !agent_id)
        return res.status(400).json({ error: 'order_item_id and agent_id are required.' });

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [[agent]] = await conn.execute(
            `SELECT id, User_name, email, telegram_chat_id, status FROM users WHERE id = ? AND role = 'agent'`,
            [agent_id]
        );
        if (!agent) return res.status(404).json({ error: 'Agent not found.' });
        if (agent.status === 'inactive' || agent.status === 'suspended')
            return res.status(400).json({ error: `Agent account is ${agent.status}.` });

        const [[item]] = await conn.execute(
            `SELECT oi.id, oi.order_id, oi.delivery_fee,
                    p.name_en AS product_name,
                    u.User_name AS buyer_name, u.phone_number AS buyer_phone,
                    u.email AS buyer_email, u.telegram_chat_id AS buyer_tg,
                    a.city, a.subcity_region, a.specific_address
             FROM order_items oi
             JOIN products p   ON oi.product_id = p.id
             JOIN orders o     ON oi.order_id   = o.id
             JOIN users u      ON o.user_id     = u.id
             JOIN addresses a  ON o.address_id  = a.id
             WHERE oi.id = ?`,
            [order_item_id]
        );
        if (!item) return res.status(404).json({ error: 'Order item not found.' });

        const [[existing]] = await conn.execute(
            `SELECT id FROM deliveries WHERE order_item_id = ?`, [order_item_id]
        );
        if (existing) return res.status(400).json({ error: 'Delivery record already exists. Use reassign.' });

        await conn.execute(
            `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status) VALUES (?, ?, ?, 'assigned')`,
            [order_item_id, agent_id, item.delivery_fee || 0]
        );
        await conn.execute(
            `UPDATE order_items SET item_status = 'assigned', delivery_handler = 'platform' WHERE id = ?`,
            [order_item_id]
        );

        await conn.commit();

        // Notify agent
        notify.sendToAgent(
            agent.phone_number,
            agent.telegram_chat_id,
            `🚚 New delivery assigned!\nOrder #${item.order_id}\nProduct: ${item.product_name}\nBuyer: ${item.buyer_name} (${item.buyer_phone})\nDeliver to: ${item.city}${item.subcity_region ? ', ' + item.subcity_region : ''}\nAddress: ${item.specific_address || 'See dashboard'}\nFee: ${item.delivery_fee} ETB`
        ).catch(() => {});

        res.json({ success: true, message: `Assigned to ${agent.User_name}.` });
    } catch (err) {
        await conn.rollback();
        console.error('Assign error:', err);
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// ══════════════════════════════════════════════════════════════════════════
//  REPLACE: PATCH /api/admin/deliveries/:itemId/reassign
//  Now notifies new agent AND old agent
// ══════════════════════════════════════════════════════════════════════════
app.patch('/api/admin/deliveries/:itemId/reassign', authenticateToken, isAdmin, async (req, res) => {
    const { agent_id } = req.body;
    if (!agent_id) return res.status(400).json({ error: 'agent_id is required.' });

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [[newAgent]] = await conn.execute(
            `SELECT id, User_name, email, telegram_chat_id, status FROM users WHERE id = ? AND role = 'agent'`,
            [agent_id]
        );
        if (!newAgent) return res.status(404).json({ error: 'Agent not found.' });
        if (newAgent.status === 'inactive' || newAgent.status === 'suspended')
            return res.status(400).json({ error: `Agent account is ${newAgent.status}.` });

        const [[delivery]] = await conn.execute(
            `SELECT d.id, d.status, d.agent_id, d.delivery_fee,
                    oi.order_id,
                    p.name_en AS product_name,
                    u_buyer.User_name AS buyer_name, u_buyer.phone_number AS buyer_phone,
                    a.city, a.subcity_region, a.specific_address
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             JOIN products p     ON oi.product_id = p.id
             JOIN orders o       ON oi.order_id = o.id
             JOIN users u_buyer  ON o.user_id = u_buyer.id
             JOIN addresses a    ON o.address_id = a.id
             WHERE d.order_item_id = ?`,
            [req.params.itemId]
        );
        if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
        if (['delivered', 'cancelled'].includes(delivery.status))
            return res.status(400).json({ error: `Cannot reassign a ${delivery.status} delivery.` });

        // Get old agent for deassignment notification
        let oldAgent = null;
        if (delivery.agent_id && delivery.agent_id !== parseInt(agent_id)) {
            const [[oa]] = await conn.execute(
                `SELECT User_name, email, telegram_chat_id FROM users WHERE id = ?`, [delivery.agent_id]
            );
            oldAgent = oa;
        }

        await conn.execute(
            `UPDATE deliveries SET agent_id = ?, status = 'assigned', agent_submitted_code = NULL WHERE id = ?`,
            [agent_id, delivery.id]
        );
        await conn.execute(
            `UPDATE order_items SET item_status = 'assigned' WHERE id = ?`, [req.params.itemId]
        );

        await conn.commit();

        const deliveryInfo = {
            order_id: delivery.order_id, product_name: delivery.product_name,
            buyer_name: delivery.buyer_name, buyer_phone: delivery.buyer_phone,
            city: delivery.city, subcity: delivery.subcity_region,
            address: delivery.specific_address, delivery_fee: delivery.delivery_fee
        };

        // Notify new agent
        notify.sendToAgent(
            newAgent.phone_number,
            newAgent.telegram_chat_id,
            `🔄 Delivery reassigned to you!\nOrder #${deliveryInfo.order_id}\nProduct: ${deliveryInfo.product_name}\nBuyer: ${deliveryInfo.buyer_name} (${deliveryInfo.buyer_phone})\nDeliver to: ${deliveryInfo.city}${deliveryInfo.subcity ? ', ' + deliveryInfo.subcity : ''}\nFee: ${deliveryInfo.delivery_fee} ETB\nStatus reset to Assigned.`
        ).catch(() => {});

        // Notify old agent they were removed
        if (oldAgent) {
            notify.sendToAgent(
                null,
                oldAgent.telegram_chat_id,
                `ℹ️ Order #${delivery.order_id} (${delivery.product_name}) has been reassigned to another agent. No action needed from you.`
            ).catch(() => {});
        }

        res.json({ success: true, message: `Reassigned to ${newAgent.User_name}.` });
    } catch (err) {
        await conn.rollback();
        console.error('Reassign error:', err);
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// ══════════════════════════════════════════════════════════════════════════
//  REPLACE: PATCH /api/deliveries/:itemId/status
//  Now notifies buyer when delivery goes 'on_the_way'
// ══════════════════════════════════════════════════════════════════════════
app.patch('/api/deliveries/:itemId/status', authenticateToken, async (req, res) => {
    const { status } = req.body;
    const allowed = ['picked_up', 'on_the_way'];
    if (!allowed.includes(status))
        return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });

    try {
        const [[delivery]] = await db.execute(
            `SELECT d.id, d.status, d.agent_id, d.delivery_fee,
                    oi.order_id,
                    p.name_en AS product_name,
                    u_agent.User_name AS agent_name, u_agent.phone_number AS agent_phone,
                    u_buyer.User_name AS buyer_name, u_buyer.email AS buyer_email,
                    u_buyer.telegram_chat_id AS buyer_tg
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             JOIN products p     ON oi.product_id = p.id
             JOIN orders o       ON oi.order_id = o.id
             JOIN users u_agent  ON d.agent_id = u_agent.id
             JOIN users u_buyer  ON o.user_id = u_buyer.id
             WHERE d.order_item_id = ?`,
            [req.params.itemId]
        );
        if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
        if (parseInt(delivery.agent_id) !== parseInt(req.user.id))
            return res.status(403).json({ error: 'Not your delivery.' });

        const transitions = { assigned: 'picked_up', picked_up: 'on_the_way' };
        if (transitions[delivery.status] !== status)
            return res.status(400).json({ error: `Cannot go from ${delivery.status} to ${status}.` });

        await db.execute(`UPDATE deliveries SET status = ? WHERE id = ?`, [status, delivery.id]);
        await db.execute(`UPDATE order_items SET item_status = ? WHERE id = ?`, [status, req.params.itemId]);

        // Notify buyer when out for delivery
        if (status === 'on_the_way') {
            if (delivery.buyer_email) {
                notify.sendEmail(
                    delivery.buyer_email,
                    `🛵 Your Order is On The Way — #${delivery.order_id}`,
                    `<p>Hi <strong>${delivery.buyer_name}</strong>, your item is out for delivery!</p>
                     <p>Product: ${delivery.product_name}<br>
                     Agent: ${delivery.agent_name} (${delivery.agent_phone})</p>
                     <p>Please be ready to provide your secret confirmation code when the agent arrives.</p>`
                ).catch(() => {});
            }
        }

        res.json({ success: true, new_status: status });
    } catch (err) {
        console.error('Status Update Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ══════════════════════════════════════════════════════════════════════════
//  REPLACE: POST /api/admin/deliveries/:itemId/approve
//  Now notifies buyer of successful delivery
// ══════════════════════════════════════════════════════════════════════════
app.post('/api/admin/deliveries/:itemId/approve', authenticateToken, isAdmin, async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [[delivery]] = await conn.execute(
            `SELECT d.id, d.status, d.agent_submitted_code, oi.secret_code, oi.order_id,
                    u_buyer.User_name AS buyer_name, u_buyer.email AS buyer_email,
                    u_buyer.telegram_chat_id AS buyer_tg
             FROM deliveries d
             JOIN order_items oi ON oi.id = d.order_item_id
             JOIN orders o       ON oi.order_id = o.id
             JOIN users u_buyer  ON o.user_id = u_buyer.id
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
            `UPDATE deliveries SET status = 'delivered', approved_at = NOW() WHERE id = ?`, [delivery.id]
        );
        await conn.execute(
            `UPDATE order_items SET item_status = 'delivered' WHERE id = ?`, [req.params.itemId]
        );
        await checkOrderCompletion(conn, delivery.order_id);
        await conn.commit();

        // Notify buyer
        if (delivery.buyer_email) {
            notify.sendEmail(
                delivery.buyer_email,
                `🎉 Order #${delivery.order_id} Delivered — EthioMarket`,
                `<p>Hi <strong>${delivery.buyer_name}</strong>, your order has been delivered successfully!</p>
                 <p>Thank you for shopping with EthioMarket. 🛒</p>`
            ).catch(() => {});
        }

        res.json({ success: true, message: 'Delivery approved and marked as delivered.' });
    } catch (err) {
        await conn.rollback();
        console.error('Approve Error:', err);
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// ══════════════════════════════════════════════════════════════════════════
//  ALSO: notify buyer when admin approves payment (non-COD orders)
//  Add this to the existing PATCH /api/admin/orders/:id/verify handler
//  inside the 'approve' branch, after the UPDATE:
//
//  const [[orderInfo]] = await db.execute(
//      `SELECT o.total_amount, u.User_name, u.email, u.telegram_chat_id,
//              GROUP_CONCAT(p.name_en SEPARATOR ', ') AS products_summary
//       FROM orders o JOIN users u ON o.user_id = u.id
//       JOIN order_items oi ON oi.order_id = o.id
//       JOIN products p ON oi.product_id = p.id
//       WHERE o.id = ? GROUP BY o.id`, [id]
//  );
//  notify.sendEmail(buyer.email, `✅ Order Confirmed`, `...`) // notify buyer
//      { name: orderInfo.User_name, email: orderInfo.email, telegram_chat_id: orderInfo.telegram_chat_id },
//      { order_id: id, products_summary: orderInfo.products_summary, total: orderInfo.total_amount }
//  ).catch(() => {});
// ══════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════
//  NEW: GET /api/cart/delivery-estimate
//  Returns per-item delivery fees so cart.html can show a real total
// ══════════════════════════════════════════════════════════════════════════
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
            if (ids.length) {
                whereClause += ` AND c.id IN (${ids.join(',')})`;
            }
        }

        const [items] = await db.execute(
            `SELECT c.id AS cart_id, c.quantity, p.base_price, p.free_delivery,
                    p.delivery_type, p.custom_delivery_fee, u.role AS seller_role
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

// ══════════════════════════════════════════════════════════════════════════
//  REPLACE: calcDeliveryFee
//  Now respects per-product delivery_type set by seller in sellbuy.html
//  delivery_type: 'cod_only' | 'free' | 'custom' | 'platform'
// ══════════════════════════════════════════════════════════════════════════
function calcDeliveryFee(product, address) {
    // Per-product delivery type overrides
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

// ══════════════════════════════════════════════════════════════════════════
//  NEW: STALE DELIVERY CRON JOB
//  Runs every hour. Alerts agents with pickups >24h old. Alerts admin for
//  deliveries with no agent >6h old.
//  Add this after your route definitions, before app.listen()
// ══════════════════════════════════════════════════════════════════════════
cron.schedule('0 * * * *', async () => {
    console.log('[CRON] Checking stale deliveries...');
    try {
        // Stale assigned deliveries — agent has not picked up in 24h
        const [staleAssigned] = await db.execute(`
            SELECT d.id, d.order_item_id, d.created_at,
                   u_agent.User_name, u_agent.email, u_agent.telegram_chat_id,
                   p.name_en AS product_name, oi.order_id
            FROM deliveries d
            JOIN order_items oi ON oi.id = d.order_item_id
            JOIN products p     ON oi.product_id = p.id
            JOIN users u_agent  ON d.agent_id = u_agent.id
            WHERE d.status = 'assigned'
              AND d.created_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `);
        for (const d of staleAssigned) {
            const hoursAgo = Math.floor((Date.now() - new Date(d.created_at)) / 3600000);
            notify.sendToAgent(
                null,
                d.telegram_chat_id,
                `⏰ Reminder: Order #${d.order_id} (${d.product_name}) was assigned ${hoursAgo}h ago and not picked up. Please action or contact admin.`
            ).catch(() => {});
            if (d.email) {
                notify.sendEmail(
                    d.email,
                    `⏰ Pickup Reminder — Order #${d.order_id}`,
                    `<p>Hi ${d.User_name}, Order #${d.order_id} has been waiting ${hoursAgo} hours. Please pick it up or notify admin.</p>`
                ).catch(() => {});
            }
        }

        // Unassigned deliveries >6h old — alert admin
        const [unassignedOld] = await db.execute(`
            SELECT d.id, oi.order_id, p.name_en AS product_name,
                   u_buyer.User_name AS buyer_name, d.created_at
            FROM deliveries d
            JOIN order_items oi ON oi.id = d.order_item_id
            JOIN products p     ON oi.product_id = p.id
            JOIN orders o       ON oi.order_id = o.id
            JOIN users u_buyer  ON o.user_id = u_buyer.id
            WHERE d.agent_id IS NULL
              AND d.status = 'unassigned'
              AND d.created_at < DATE_SUB(NOW(), INTERVAL 6 HOUR)
        `);
        for (const d of unassignedOld) {
            const hoursAgo = Math.floor((Date.now() - new Date(d.created_at)) / 3600000);
            if (process.env.ADMIN_TELEGRAM_CHAT_ID) {
                notify.sendToAgent(null, process.env.ADMIN_TELEGRAM_CHAT_ID,
                    `🚨 Unassigned delivery!\nOrder #${d.order_id} (${d.product_name}) has had no agent for ${hoursAgo}h.\nBuyer: ${d.buyer_name}\nAssign in admin dashboard.`
                ).catch(() => {});
            }
        }
    } catch (err) {
        console.error('[CRON] Stale delivery check error:', err.message);
    }
});

// ══════════════════════════════════════════════════════════════════════════
//  DB MIGRATION — Run these SQL statements once on your database
// ══════════════════════════════════════════════════════════════════════════
/*
-- Add notification fields to users
ALTER TABLE users
  ADD COLUMN email VARCHAR(255) NULL,
  ADD COLUMN telegram_chat_id VARCHAR(100) NULL;

-- Add delivery type fields to products
ALTER TABLE products
  ADD COLUMN delivery_type ENUM('platform','free','custom','cod_only') NOT NULL DEFAULT 'platform',
  ADD COLUMN custom_delivery_fee DECIMAL(10,2) NULL;

-- Add 'unassigned' to deliveries status
ALTER TABLE deliveries
  MODIFY COLUMN status ENUM('unassigned','assigned','picked_up','on_the_way','pending_approval','delivered','cancelled') NOT NULL DEFAULT 'unassigned';

-- Add 'partially_complete','unassigned' to order_items item_status
ALTER TABLE order_items
  MODIFY COLUMN item_status ENUM(
    'waiting_seller_shipment','unassigned','assigned','picked_up',
    'on_the_way','pending_approval','shipped','delivered','cancelled'
  ) NULL;
*/