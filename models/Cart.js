import mongoose from "mongoose";

const cartSchema = new mongoose.Schema({
    cartId: { type: String, required: true, unique: true, index: true },
    id: String,
    cartToken: { type: String, index: true },
    websiteId: String,
    created: Number,
    items: [mongoose.Schema.Types.Mixed],
    itemCount: Number,
    subtotal: String,
    shippingTotal: String,
    taxTotal: String,
    discountTotal: String,
    giftCardTotal: String,
    grandTotal: String,
    shippingLocation: mongoose.Schema.Types.Mixed,
    taxes: [mongoose.Schema.Types.Mixed],
    discounts: [mongoose.Schema.Types.Mixed],
    giftCards: [mongoose.Schema.Types.Mixed],
    cartType: Number,
    requiresShipping: Boolean,
    purelyDigital: Boolean,
    hasDigital: Boolean,
    shippingOptions: [mongoose.Schema.Types.Mixed],
    shippingOptionsStatus: String,
    fulfillmentOptions: [mongoose.Schema.Types.Mixed],
    cartFulfillmentGroups: [mongoose.Schema.Types.Mixed]
}, { timestamps: true });

export const Cart = mongoose.model("Cart", cartSchema);
