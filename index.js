import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { FygaroWebhookValidator } from "./utils/webhookValidator.js";
import { connectDB } from "./config/database.js";
import { Cart } from "./models/Cart.js";
import { Order } from "./models/Order.js";
import { Payment } from "./models/Payment.js";
import { normalizeCart, mergeCartData } from "./utils.js";
import { sendCustomerOrderConfirmation, sendStoreOwnerNotification } from "./utils/emailService.js";
import dotenv from "dotenv";

dotenv.config()
const app = express();
app.use(cors());

// For webhook endpoint, we need raw body for signature verification
app.use("/api/webhook", express.raw({ type: "application/json" }));
app.use(express.json());

// Connect to MongoDB
connectDB();

// Replace with your real data
const secret = process.env.FYGARO_SECRET || "secret";
const buttonUrl = "https://www.fygaro.com/en/pb/f42a0cd1-46db-48a6-94b0-527ed906e13c/";

// Header required by Fygaro
const header = {
    alg: "HS256",
    typ: "JWT",
    kid: process.env.FYGARO_KID || "kid"
};



// API 1: Create cart - accepts cart data, returns success and cartId
app.post("/api/create-cart", async (req, res) => {
    try {
        let { cartData, newItem } = req.body;

        console.log("Received cartData:", JSON.stringify(cartData, null, 2));
        if (newItem) {
            console.log("Received newItem:", JSON.stringify(newItem, null, 2));
        }

        if (!cartData) {
            return res.status(400).json({ error: "Cart data is required" });
        }

        // Normalize incoming cart data
        const normalized = normalizeCart(cartData);
        console.log("Normalized cartData:", JSON.stringify(normalized, null, 2));

        if (!normalized) {
            return res.status(400).json({ error: "Failed to normalize cart data" });
        }

        // If newItem is provided, update the matching product's image
        if (newItem && newItem.text && newItem.image) {
            const productName = newItem.text.trim().toLowerCase();
            console.log(`Updating image for product: "${productName}"`);
            
            // Find and update the matching item by name
            if (normalized.items && Array.isArray(normalized.items)) {
                normalized.items = normalized.items.map(item => {
                    const itemName = (item.name || '').trim().toLowerCase();
                    if (itemName === productName) {
                        console.log(`✓ Found matching product, updating image`);
                        return {
                            ...item,
                            image: {
                                url: newItem.image,
                                urls: { https: newItem.image }
                            }
                        };
                    }
                    return item;
                });
            }
        }

        // Check if cart already exists by cartToken or id
        let existingCart = null;
        if (normalized.cartToken) {
            existingCart = await Cart.findOne({ cartToken: normalized.cartToken });
        } else if (normalized.id) {
            existingCart = await Cart.findOne({ id: normalized.id });
        }

        let cartId;
        let message;

        // Check if cart is empty (no items or itemCount is 0)
        const isEmpty = !normalized.items || normalized.items.length === 0 || normalized.itemCount === 0;

        // If cart exists, merge data; otherwise create new
        if (existingCart) {
            if (isEmpty) {
                // If incoming cart is empty, replace with empty cart data (clear the cart)
                await Cart.updateOne({ _id: existingCart._id }, {
                    ...normalized,
                    items: [],
                    itemCount: 0,
                    subtotal: "0.00",
                    grandTotal: "0.00"
                });
                cartId = existingCart.cartId;
                message = "Cart cleared successfully";
                console.log("Cleared cart:", cartId);
            } else {
                // Merge with existing cart data
                const merged = mergeCartData(existingCart.toObject(), normalized);
                await Cart.updateOne({ _id: existingCart._id }, merged);
                cartId = existingCart.cartId;
                message = "Cart updated successfully";
                console.log("Merged with existing cart:", cartId);
            }
        } else {
            // Create new cart with UUID
            cartId = uuidv4();
            const newCart = new Cart({
                cartId,
                ...normalized,
                items: isEmpty ? [] : normalized.items,
                itemCount: isEmpty ? 0 : normalized.itemCount
            });
            await newCart.save();
            message = isEmpty ? "Empty cart created" : "Cart created successfully";
            console.log("Created new cart:", cartId);
        }

        // Get the cart to return id and cartToken
        const cartDoc = await Cart.findOne({ cartId });
        
        res.json({ 
            success: true, 
            message, 
            cartId,
            id: cartDoc?.id,
            cartToken: cartDoc?.cartToken
        });
    } catch (error) {
        console.error("Error creating/updating cart:", error);
        res.status(500).json({ error: "Failed to process cart data" });
    }
});

// API 2: Get cart - fetch a specific cart by cartId, id, or cartToken
app.get("/api/cart/:identifier", async (req, res) => {
    try {
        const { identifier } = req.params;

        if (!identifier) {
            return res.status(400).json({ error: "Cart identifier is required" });
        }

        // Try to find cart by cartId, id, or cartToken
        const cart = await Cart.findOne({
            $or: [
                { cartId: identifier },
                { id: identifier },
                { cartToken: identifier }
            ]
        });

        if (!cart) {
            return res.status(404).json({ error: "Cart not found" });
        }

        res.json({ success: true, cart: cart.toObject() });
    } catch (error) {
        console.error("Error fetching cart:", error);
        res.status(500).json({ error: "Failed to fetch cart" });
    }
});

// API 3: Create payment - accepts cart identifier (cartId, id, or cartToken) and billing info
app.post("/api/create-payment", async (req, res) => {
    try {
        const { cartId, formData } = req.body;

        console.log("Received formData:", formData);

        if (!cartId) {
            return res.status(400).json({ error: "Cart identifier is required" });
        }

        // Validate billing information
        if (!formData) {
            return res.status(400).json({ error: "Billing information is required" });
        }

        const requiredFields = ['firstName', 'lastName', 'email', 'phone', 'address', 'city', 'state', 'zipCode', 'country'];
        const missingFields = requiredFields.filter(field => !formData[field] || formData[field].trim() === '');
        
        if (missingFields.length > 0) {
            return res.status(400).json({ 
                error: "Missing required billing information", 
                missingFields 
            });
        }

        console.log("Received cart identifier:", cartId);

        // Retrieve cart data from MongoDB using any identifier
        const cart = await Cart.findOne({
            $or: [
                { cartId: cartId },
                { id: cartId },
                { cartToken: cartId }
            ]
        });

        if (!cart) {
            return res.status(404).json({ error: "Cart not found" });
        }

        console.log("Found cart with cartId:", cart.cartId);

        const cartData = cart.toObject();

        // Add fixed shipping fee if cart requires shipping
        const SHIPPING_FEE = 20.00;
        let finalAmount = parseFloat(cartData.grandTotal || "0");
        
        // if (cartData.requiresShipping !== false) {
            finalAmount += SHIPPING_FEE;
            console.log(`Added shipping fee: $${SHIPPING_FEE}. New total: $${finalAmount.toFixed(2)}`);
        // }

        // Build the JWT payload for payment
        const payload = {
            amount: finalAmount.toFixed(2),
            currency: "USD",
            custom_reference: cartData.id || cartData.reference || cartId,
            exp: Math.floor(Date.now() / 1000) + (60 * 10) // expires in 10 mins
        };

        // Generate the payment token
        const token = jwt.sign(payload, secret, { header });

        // Build payment link
        const paymentLink = `${buttonUrl}?jwt=${token}`;

        // Create order with billing information (use the actual cart.cartId)
        const orderId = uuidv4();
        const orderData = {
            orderId,
            cartId: cart.cartId,
            status: "pending",
            billingInfo: {
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                phone: formData.phone,
                address: formData.address,
                city: formData.city,
                state: formData.state,
                zipCode: formData.zipCode,
                country: formData.country
            },
            amount: finalAmount.toFixed(2),
            currency: "USD",
            paymentToken: token,
            paymentLink,
            shippingFee: cartData.requiresShipping !== false ? SHIPPING_FEE.toFixed(2) : "0.00"
        };

        console.log("Order data:", orderData);

        const order = await Order.create(orderData);
        console.log("Created order:", orderId);

        res.json({
            success: true,
            paymentLink,
            token,
            orderId: order.orderId
        });
    } catch (error) {
        console.error("Error creating payment:", error);
        res.status(500).json({ error: "Failed to create payment" });
    }
});

// Initialize Fygaro webhook validator
const validator = new FygaroWebhookValidator({
    secrets: [
        process.env.FYGARO_SECRET || secret
    ],
    maxAge: 300
});


app.post("/api/webhook", async (req, res) => {
    try {
        // Verify webhook signature
        const sigHeader = req.headers["fygaro-signature"];
        const rawBody = req.body;

        if (!sigHeader || !rawBody) {
            return res.status(400).json({ error: "Missing signature or body" });
        }

        if (!validator.verifySignature(sigHeader, rawBody)) {
            console.error("Invalid webhook signature");
            return res.status(400).json({ error: "Invalid signature" });
        }

        // Parse the verified body
        const webhookData = JSON.parse(rawBody.toString());
        console.log("Received webhook:", JSON.stringify(webhookData, null, 2));

        // Extract payment information from Fygaro webhook
        const {
            transactionId,
            reference,
            customReference,
            authCode,
            currency,
            amount,
            createdAt,
            card,
            client,
            billing,
            gratuity_amount
        } = webhookData;

        if (!transactionId) {
            return res.status(400).json({ error: "Transaction ID is required" });
        }

        // customReference is cartData.id || cartData.reference || cartId
        // We need to find the cart first, then find the order by cartId
        console.log("Looking for cart with customReference:", customReference);

        let cart = await Cart.findOne({
            $or: [
                { id: customReference },
                { cartId: customReference }
            ]
        });

        if (!cart) {
            console.warn("Cart not found for customReference:", customReference);
            return res.status(404).json({ error: "Cart not found" });
        }

        console.log("Found cart:", cart.cartId);

        // Find the order by cartId
        const order = await Order.findOne({ cartId: cart.cartId });

        if (!order) {
            console.warn("Order not found for cartId:", cart.cartId);
        }

        // Create or update payment record
        const paymentData = {
            transactionId,
            cartId: cart.cartId,
            reference,
            customReference,
            authCode,
            currency: currency || "USD",
            amount: amount?.toString(),
            gratuityAmount: gratuity_amount?.toString(),
            createdAt: createdAt ? new Date(createdAt) : new Date(),
            card: card ? {
                last4: card.last4,
                expMonth: card.expMonth,
                expYear: card.expYear,
                brand: card.brand
            } : undefined,
            client: client ? {
                email: client.email,
                phone: client.phone
            } : undefined,
            billing: billing ? {
                country: billing.country,
                state: billing.state,
                city: billing.city,
                locality: billing.locality,
                address: billing.address,
                postal_code: billing.postal_code
            } : undefined,
            status: "completed",
            webhookData
        };

        const payment = await Payment.findOneAndUpdate(
            { transactionId },
            paymentData,
            { upsert: true, new: true }
        );

        // Update order status and transaction ID
        if (order) {
            await Order.updateOne(
                { orderId: order.orderId },
                {
                    status: "completed",
                    transactionId
                }
            );
            console.log("Updated order status:", order.orderId);

            // Refetch order to get latest data including billingInfo
            const updatedOrder = await Order.findOne({ orderId: order.orderId });
            console.log("Refetched order with billingInfo:", updatedOrder?.billingInfo);

            // Send emails synchronously to catch errors
            console.log("🔔 Sending emails...");
            
            try {
                const customerResult = await sendCustomerOrderConfirmation(updatedOrder, payment.toObject(), cart?.toObject());
                console.log("✅ Customer email sent:", JSON.stringify(customerResult, null, 2));
            } catch (err) {
                console.error("❌ Customer email failed:", err);
                console.error("Error stack:", err.stack);
            }

            try {
                const ownerResult = await sendStoreOwnerNotification(updatedOrder, payment.toObject(), cart?.toObject());
                console.log("✅ Store owner email sent:", JSON.stringify(ownerResult, null, 2));
            } catch (err) {
                console.error("❌ Store owner email failed:", err);
                console.error("Error stack:", err.stack);
            }
        }

        console.log("Payment processed:", transactionId, "Amount:", amount);

        // Respond to webhook
        res.json({
            success: true,
            message: "Webhook processed successfully",
            transactionId,
            paymentId: payment._id,
            orderId: order?.orderId
        });

    } catch (error) {
        console.error("Error processing webhook:", error);
        res.status(500).json({ error: "Failed to process webhook" });
    }
});




const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
