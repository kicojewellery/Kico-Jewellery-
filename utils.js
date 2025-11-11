function normalizeCartItem(it) {
    // Extract product ID from multiple possible sources
    const productId = it.productId ?? it.itemId ?? it.product_id ?? it.skuProductId ?? null;

    // Extract name/title
    const name = it.productName ?? it.title ?? it.name ?? it.item?.title ?? "";

    // Extract quantity
    const quantity = Number(it.quantity ?? it.qty ?? 0) || 0;

    // Extract SKU and variant info
    const sku = it.sku ?? it.chosenVariant?.sku ?? it.variantId ?? null;
    const variantId = it.variantId ?? it.chosenVariant?.id ?? null;

    // Extract product type
    const productType = it.productType ?? (it.productType === 1 ? "PHYSICAL" : null);

    // Extract URLs and description
    const productUrl = it.productUrl ?? null;
    const productDescription = it.productDescription ?? null;

    // Extract unit price from multiple sources
    const unitPrice =
        it.unitPrice?.decimalValue ??
        it.unitPrice?.value ??
        it.item?.price?.value ??
        it.chosenVariant?.priceMoney?.value ??
        (it.purchasePriceCents ? (it.purchasePriceCents / 100).toFixed(2) : null) ??
        (it.chosenVariant?.price ? (it.chosenVariant.price / 100).toFixed(2) : null) ??
        null;

    // Extract item total
    const itemTotal =
        it.itemTotal?.decimalValue ??
        it.itemTotal?.value ??
        (it.subTotal ? (it.subTotal / 100).toFixed(2) : null) ??
        (unitPrice && quantity ? (parseFloat(unitPrice) * quantity).toFixed(2) : null);

    // Extract image
    const image = it.image ?? null;

    return {
        id: it.id ?? null,
        productId,
        name,
        quantity,
        unitPrice,
        itemTotal,
        sku,
        variantId,
        productType,
        productUrl,
        productDescription,
        variantOptions: it.variantOptions ?? it.chosenVariant?.optionValues ?? [],
        image,
        isSubscribable: it.isSubscribable ?? false,
        multipleQuantityAllowed: it.multipleQuantityAllowed ?? true
    };
}

function normalizeCart(raw) {
    if (!raw) return null;
    const candidate = raw.cart ?? raw.shoppingCart ?? raw;
    const itemsSrc = candidate.items ?? candidate.entries ?? candidate.lineItems ?? [];

    // Normalize all items
    const items = Array.isArray(itemsSrc) ? itemsSrc.map(normalizeCartItem) : [];

    // Extract financial totals
    const subtotal =
        candidate.subtotal?.decimalValue ??
        candidate.subtotal?.value ??
        (candidate.subtotalCents ? (candidate.subtotalCents / 100).toFixed(2) : null) ??
        null;

    const grandTotal =
        candidate.grandTotal?.decimalValue ??
        candidate.grandTotal?.value ??
        candidate.amountDue?.decimalValue ??
        candidate.amountDue?.value ??
        (candidate.grandTotalCents ? (candidate.grandTotalCents / 100).toFixed(2) : null) ??
        (candidate.amountDueCents ? (candidate.amountDueCents / 100).toFixed(2) : null) ??
        subtotal;

    const shippingTotal =
        candidate.shippingTotal?.decimalValue ??
        candidate.shippingTotal?.value ??
        (candidate.shippingCostCents ? (candidate.shippingCostCents / 100).toFixed(2) : null) ??
        "0.00";

    const taxTotal =
        candidate.taxTotal?.decimalValue ??
        candidate.taxTotal?.value ??
        (candidate.taxCents ? (candidate.taxCents / 100).toFixed(2) : null) ??
        "0.00";

    const discountTotal =
        candidate.discountTotal?.decimalValue ??
        candidate.discountTotal?.value ??
        (candidate.discountCents ? (candidate.discountCents / 100).toFixed(2) : null) ??
        "0.00";

    const giftCardTotal =
        candidate.appliedGiftCardBalanceTotal?.decimalValue ??
        candidate.appliedGiftCardBalanceTotal?.value ??
        (candidate.giftCardRedemptionTotalCents ? (candidate.giftCardRedemptionTotalCents / 100).toFixed(2) : null) ??
        "0.00";

    return {
        id: candidate.id ?? raw.id ?? null,
        cartToken: candidate.cartToken ?? raw.cartToken ?? null,
        websiteId: candidate.websiteId ?? raw.websiteId ?? null,
        created: candidate.created ?? raw.created ?? null,
        items,
        itemCount: candidate.totalQuantity ?? items.reduce((s, it) => s + (it.quantity || 0), 0),
        subtotal,
        shippingTotal,
        taxTotal,
        discountTotal,
        giftCardTotal,
        grandTotal,
        shippingLocation: candidate.shippingLocation ?? null,
        taxes: candidate.taxes ?? candidate.taxLineItems ?? [],
        discounts: candidate.discounts ?? candidate.coupons ?? [],
        giftCards: candidate.giftCards ?? candidate.appliedGiftCards ?? [],
        cartType: candidate.cartType ?? null,
        requiresShipping: candidate.requiresShipping ?? null,
        purelyDigital: candidate.purelyDigital ?? false,
        hasDigital: candidate.hasDigital ?? false,
        shippingOptions: candidate.shippingOptions ?? [],
        shippingOptionsStatus: candidate.shippingOptionsStatus ?? null,
        fulfillmentOptions: candidate.fulfillmentOptions ?? [],
        cartFulfillmentGroups: candidate.cartFulfillmentGroups ?? []
    };
}

function isValidValue(value) {
    // Check if value is valid (not null, undefined, or empty string)
    if (value === null || value === undefined) return false;
    if (typeof value === 'string' && value.trim() === '') return false;
    return true;
}

function mergeCartData(existing, incoming) {
    if (!existing) return incoming;
    if (!incoming) return existing;

    // Merge items by ID or productId
    const itemsMap = new Map();

    // Add existing items
    existing.items?.forEach(item => {
        const key = item.id || item.productId;
        if (key) itemsMap.set(key, item);
    });

    // Update or add incoming items
    incoming.items?.forEach(item => {
        const key = item.id || item.productId;
        if (key) {
            const existingItem = itemsMap.get(key);
            if (existingItem) {
                // Merge item data, only use incoming values if they're valid
                const merged = { ...existingItem };
                Object.entries(item).forEach(([k, v]) => {
                    // Only overwrite if incoming value is valid OR existing value doesn't exist
                    if (isValidValue(v) || !isValidValue(existingItem[k])) {
                        merged[k] = v;
                    }
                });
                itemsMap.set(key, merged);
            } else {
                itemsMap.set(key, item);
            }
        }
    });

    // Merge cart data, only use incoming values if they're valid
    const merged = { ...existing };
    Object.entries(incoming).forEach(([key, value]) => {
        if (key === 'items') {
            // Items are handled separately above
            return;
        }
        // Only overwrite if incoming value is valid OR existing value doesn't exist
        if (isValidValue(value) || !isValidValue(existing[key])) {
            merged[key] = value;
        }
    });

    merged.items = Array.from(itemsMap.values());
    return merged;
}



export { normalizeCart, mergeCartData };