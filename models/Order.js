import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    orderId: { type: String, required: true, unique: true, index: true },
    cartId: { type: String, required: true, index: true },
    status: {
        type: String,
        enum: ["pending", "processing", "completed", "failed", "cancelled"],
        default: "pending"
    },
    billingInfo: {
        firstName: String,
        lastName: String,
        email: String,
        phone: String,
        address: String,
        city: String,
        state: String,
        zipCode: String,
        country: String
    },
    amount: String,
    currency: String,
    shippingFee: String,
    paymentToken: String,
    paymentLink: String,
    transactionId: String
}, { timestamps: true });

export const Order = mongoose.model("Order", orderSchema);
