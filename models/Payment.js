import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
    transactionId: { type: String, required: true, unique: true, index: true },
    cartId: { type: String, required: true, index: true },
    reference: String,
    customReference: { type: String, index: true },
    authCode: String,
    currency: String,
    amount: String,
    gratuityAmount: String,
    createdAt: Date,
    card: {
        last4: String,
        expMonth: Number,
        expYear: Number,
        brand: String
    },
    client: {
        email: String,
        phone: String
    },
    billing: {
        country: {
            name: String,
            code: String
        },
        state: {
            name: String
        },
        city: {
            name: String
        },
        locality: {
            name: String
        },
        address: String,
        postal_code: String
    },
    status: {
        type: String,
        enum: ["pending", "completed", "failed", "refunded"],
        default: "completed"
    },
    webhookData: mongoose.Schema.Types.Mixed
}, { timestamps: true });

export const Payment = mongoose.model("Payment", paymentSchema);
