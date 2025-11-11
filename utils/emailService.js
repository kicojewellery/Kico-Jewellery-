import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendCustomerOrderConfirmation(order, payment, cart) {
    try {
        const { billingInfo, amount, orderId } = order;
        const { transactionId, card, client, gratuityAmount } = payment;

        // Build items list
        const itemsList = cart?.items?.map(item =>
            `<tr>
                <td style="padding: 16px 12px; border-bottom: 1px solid #e5e7eb;">
                    <div style="font-weight: 500; color: #111827; margin-bottom: 4px;">${item.name || 'Product'}</div>
                    <div style="font-size: 13px; color: #6b7280;">Qty: ${item.quantity || 0}</div>
                </td>
                <td style="padding: 16px 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">
                    <div style="font-weight: 500; color: #111827;">$${item.itemTotal || '0.00'}</div>
                    <div style="font-size: 13px; color: #6b7280;">$${item.unitPrice || '0.00'} each</div>
                </td>
            </tr>`
        ).join('') || '';

        const emailHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { 
            margin: 0; 
            padding: 0; 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            background-color: #f9fafb;
            line-height: 1.6;
        }
        .email-wrapper { 
            max-width: 600px; 
            margin: 0 auto; 
            background-color: #ffffff;
        }
        .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 48px 32px;
            text-align: center;
        }
        .header-icon {
            width: 64px;
            height: 64px;
            background-color: rgba(255, 255, 255, 0.2);
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 16px;
        }
        .checkmark {
            width: 32px;
            height: 32px;
            border: 3px solid #ffffff;
            border-radius: 50%;
            display: inline-block;
            position: relative;
        }
        .checkmark:after {
            content: '';
            position: absolute;
            left: 8px;
            top: 4px;
            width: 8px;
            height: 14px;
            border: solid white;
            border-width: 0 3px 3px 0;
            transform: rotate(45deg);
        }
        .header h1 { 
            color: #ffffff; 
            margin: 0;
            font-size: 28px;
            font-weight: 600;
            letter-spacing: -0.5px;
        }
        .header p {
            color: rgba(255, 255, 255, 0.9);
            margin: 8px 0 0 0;
            font-size: 16px;
        }
        .content { 
            padding: 40px 32px;
        }
        .greeting {
            font-size: 18px;
            color: #111827;
            margin: 0 0 8px 0;
            font-weight: 500;
        }
        .intro-text {
            color: #6b7280;
            margin: 0 0 32px 0;
            font-size: 15px;
        }
        .card {
            background-color: #f9fafb;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 24px;
            margin: 24px 0;
        }
        .card h2 {
            margin: 0 0 16px 0;
            font-size: 18px;
            color: #111827;
            font-weight: 600;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
            padding: 12px 0;
            border-bottom: 1px solid #e5e7eb;
        }
        .info-row:last-child {
            border-bottom: none;
        }
        .info-label {
            color: #6b7280;
            font-size: 14px;
        }
        .info-value {
            color: #111827;
            font-weight: 500;
            font-size: 14px;
            text-align: right;
        }
        .items-table {
            width: 100%;
            border-collapse: collapse;
            margin: 16px 0;
        }
        .summary-row {
            display: flex;
            justify-content: space-between;
            padding: 10px 0;
            font-size: 14px;
        }
        .summary-label {
            color: #6b7280;
        }
        .summary-value {
            color: #111827;
            font-weight: 500;
        }
        .total-row {
            display: flex;
            justify-content: space-between;
            padding: 16px 0;
            border-top: 2px solid #e5e7eb;
            margin-top: 8px;
        }
        .total-label {
            color: #111827;
            font-weight: 600;
            font-size: 16px;
        }
        .total-amount {
            color: #667eea;
            font-weight: 700;
            font-size: 24px;
        }
        .address-block {
            color: #374151;
            line-height: 1.8;
            font-size: 14px;
        }
        .footer {
            background-color: #f9fafb;
            padding: 32px;
            text-align: center;
            border-top: 1px solid #e5e7eb;
        }
        .footer p {
            color: #6b7280;
            font-size: 13px;
            margin: 8px 0;
        }
        .divider {
            height: 1px;
            background-color: #e5e7eb;
            margin: 24px 0;
        }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <div class="header">
            <div class="header-icon">
                <div class="checkmark"></div>
            </div>
            <h1>Order Confirmed!</h1>
            <p>Your payment was successful</p>
        </div>
        
        <div class="content">
            <p class="greeting">Hi ${billingInfo?.firstName || client?.firstName || 'there'},</p>
            <p class="intro-text">Thank you for your order! We've received your payment and are preparing your items for shipment.</p>
            
            <div class="card">
                <h2>Order Details</h2>
                <div class="info-row">
                    <span class="info-label">Order Date</span>
                    <span class="info-value">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                </div>
                ${card ? `
                <div class="info-row">
                    <span class="info-label">Payment Method</span>
                    <span class="info-value">${card.brand} •••• ${card.last4}</span>
                </div>
                ` : ''}
            </div>

            ${cart?.items?.length ? `
            <div class="card">
                <h2>Order Summary</h2>
                <table class="items-table">
                    <tbody>
                        ${itemsList}
                    </tbody>
                </table>
                
                <div class="divider"></div>
                
                <div class="summary-row">
                    <span class="summary-label">Subtotal</span>
                    <span class="summary-value">$${cart.subtotal || '0.00'}</span>
                </div>
                <div class="summary-row">
                    <span class="summary-label">Shipping</span>
                    <span class="summary-value">$20.00</span>
                </div>
                <div class="summary-row">
                    <span class="summary-label">Tax</span>
                    <span class="summary-value">$${cart.taxTotal || '0.00'}</span>
                </div>
                ${gratuityAmount ? `
                <div class="summary-row">
                    <span class="summary-label">Tip</span>
                    <span class="summary-value">$${gratuityAmount}</span>
                </div>
                ` : ''}
                <div class="total-row">
                    <span class="total-label">Total Paid</span>
                    <span class="total-amount">$${amount}</span>
                </div>
            </div>
            ` : ''}

            ${billingInfo ? `
            <div class="card">
                <h2>Shipping Address</h2>
                <div class="address-block">
                    <strong>${billingInfo.firstName} ${billingInfo.lastName}</strong><br>
                    ${billingInfo.address}<br>
                    ${billingInfo.city}, ${billingInfo.state} ${billingInfo.zipCode}<br>
                    ${billingInfo.country}<br>
                    <div style="margin-top: 12px;">
                        📧 ${billingInfo.email}<br>
                        📞 ${billingInfo.phone}
                    </div>
                </div>
            </div>
            ` : ''}

            <p style="color: #6b7280; font-size: 14px; margin-top: 32px;">
                We'll send you a shipping confirmation email with tracking information once your order is on its way.
            </p>
        </div>
        
        <div class="footer">
            <p><strong>Need help?</strong> Contact our support team</p>
            <p>&copy; ${new Date().getFullYear()} Kico Jewellery. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
        `;

        const { data, error } = await resend.emails.send({
            from: process.env.EMAIL_FROM,
            to: billingInfo?.email,
            subject: `Kico Jewellery Order Confirmation`,
            html: emailHtml
        });

        if (error) {
            console.error("Error sending customer email:", error);
            return { success: false, error };
        }

        console.log("Customer email sent:", data);
        return { success: true, data };
    } catch (error) {
        console.error("Error in sendCustomerOrderConfirmation:", error);
        return { success: false, error };
    }
}

export async function sendStoreOwnerNotification(order, payment, cart) {
    try {
        const { billingInfo, amount, orderId } = order;
        const { transactionId, card, gratuityAmount, client, billing } = payment;

        const customerInfo = {
            firstName: billingInfo?.firstName || client?.firstName || billing?.firstName || 'N/A',
            lastName: billingInfo?.lastName || client?.lastName || billing?.lastName || '',
            email: billingInfo?.email || client?.email || 'N/A',
            phone: billingInfo?.phone || client?.phone || 'N/A',
            address: billingInfo?.address || billing?.address || 'N/A',
            city: billingInfo?.city || billing?.city?.name || 'N/A',
            state: billingInfo?.state || billing?.state?.name || 'N/A',
            zipCode: billingInfo?.zipCode || billing?.postal_code || 'N/A',
            country: billingInfo?.country || billing?.country?.code || 'N/A'
        };

        const itemsList = cart?.items?.map(item =>
            `<tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 14px 12px;">
                    <div style="font-weight: 500; color: #111827;">${item.name || 'Unknown Product'}</div>
                </td>
                <td style="padding: 14px 12px; text-align: center; color: #374151;">${item.quantity || 0}</td>
                <td style="padding: 14px 12px; text-align: right; color: #374151;">$${item.unitPrice || '0.00'}</td>
                <td style="padding: 14px 12px; text-align: right;">
                    <strong style="color: #111827;">$${item.itemTotal || '0.00'}</strong>
                </td>
            </tr>`
        ).join('') || '';

        const emailHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { 
            margin: 0; 
            padding: 0; 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            background-color: #f9fafb;
            line-height: 1.6;
        }
        .email-wrapper { 
            max-width: 700px; 
            margin: 0 auto; 
            background-color: #ffffff;
        }
        .header { 
            background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%);
            padding: 48px 32px;
            text-align: center;
        }
        .header-icon {
            width: 72px;
            height: 72px;
            background-color: rgba(255, 255, 255, 0.2);
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 16px;
            font-size: 36px;
        }
        .header h1 { 
            color: #ffffff; 
            margin: 0;
            font-size: 32px;
            font-weight: 700;
            letter-spacing: -0.5px;
        }
        .header-amount {
            color: #ffffff;
            font-size: 48px;
            font-weight: 700;
            margin: 16px 0 8px 0;
            letter-spacing: -1px;
        }
        .header-subtitle {
            color: rgba(255, 255, 255, 0.9);
            font-size: 16px;
            margin: 0;
        }
        .content { 
            padding: 40px 32px;
        }
        .alert-banner {
            background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
            border-left: 4px solid #f59e0b;
            padding: 20px 24px;
            border-radius: 8px;
            margin-bottom: 32px;
        }
        .alert-banner strong {
            color: #92400e;
            font-size: 16px;
            display: block;
            margin-bottom: 4px;
        }
        .alert-banner p {
            color: #78350f;
            margin: 0;
            font-size: 14px;
        }
        .card {
            background-color: #ffffff;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 24px;
            margin: 24px 0;
        }
        .card h2 {
            margin: 0 0 20px 0;
            font-size: 18px;
            color: #111827;
            font-weight: 600;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 12px;
        }
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
        }
        .info-item {
            padding: 12px;
            background-color: #f9fafb;
            border-radius: 6px;
        }
        .info-label {
            color: #6b7280;
            font-size: 13px;
            margin-bottom: 4px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .info-value {
            color: #111827;
            font-weight: 600;
            font-size: 15px;
        }
        .items-table {
            width: 100%;
            border-collapse: collapse;
            margin: 16px 0;
            background-color: #ffffff;
        }
        .items-table th {
            background-color: #f9fafb;
            padding: 12px;
            text-align: left;
            font-size: 13px;
            font-weight: 600;
            color: #6b7280;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            border-bottom: 2px solid #e5e7eb;
        }
        .totals-section {
            background-color: #f9fafb;
            padding: 20px;
            border-radius: 8px;
            margin-top: 16px;
        }
        .total-line {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            color: #374151;
            font-size: 14px;
        }
        .grand-total {
            display: flex;
            justify-content: space-between;
            padding: 16px 0;
            border-top: 2px solid #e5e7eb;
            margin-top: 8px;
        }
        .grand-total-label {
            color: #111827;
            font-weight: 700;
            font-size: 18px;
        }
        .grand-total-amount {
            color: #3b82f6;
            font-weight: 700;
            font-size: 28px;
        }
        .address-box {
            background-color: #f9fafb;
            padding: 20px;
            border-radius: 8px;
            border-left: 4px solid #3b82f6;
        }
        .address-box p {
            margin: 4px 0;
            color: #374151;
            line-height: 1.8;
        }
        .address-box strong {
            color: #111827;
            font-size: 16px;
        }
        .footer {
            background-color: #1f2937;
            padding: 32px;
            text-align: center;
            color: #9ca3af;
        }
        .footer p {
            margin: 8px 0;
            font-size: 13px;
        }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <div class="header">
            <div class="header-icon">🎉</div>
            <h1>New Order Received</h1>
            <div class="header-amount">$${amount}</div>
            <p class="header-subtitle">Order #${orderId}</p>
        </div>
        
        <div class="content">
            <div class="alert-banner">
                <strong>⚡ Action Required</strong>
                <p>A new paid order has been received. Please process and prepare for shipment.</p>
            </div>
            
            <div class="card">
                <h2>📦 Order Information</h2>
                <div class="info-grid">
                    
                    <div class="info-item">
                        <div class="info-label">Order Date</div>
                        <div class="info-value">${new Date().toLocaleString('en-US', { 
                            month: 'short', 
                            day: 'numeric', 
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                        })}</div>
                    </div>
                    ${card ? `
                    <div class="info-item">
                        <div class="info-label">Payment Method</div>
                        <div class="info-value">${card.brand} •••• ${card.last4}</div>
                    </div>
                    ` : ''}
                </div>
                ${gratuityAmount ? `
                <div style="margin-top: 16px; padding: 16px; background-color: #f0fdf4; border: 1px solid #86efac; border-radius: 8px;">
                    <div style="color: #166534; font-weight: 600;">💝 Tip Included: $${gratuityAmount}</div>
                </div>
                ` : ''}
            </div>

            <div class="card">
                <h2>👤 Customer Information</h2>
                <div class="info-grid">
                    <div class="info-item">
                        <div class="info-label">Name</div>
                        <div class="info-value">${customerInfo.firstName} ${customerInfo.lastName}</div>
                    </div>
                    <div class="info-item">
                        <div class="info-label">Email</div>
                        <div class="info-value">${customerInfo.email}</div>
                    </div>
                    <div class="info-item" style="grid-column: 1 / -1;">
                        <div class="info-label">Phone</div>
                        <div class="info-value">${customerInfo.phone}</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <h2>🚚 Shipping Address</h2>
                <div class="address-box">
                    <p><strong>${customerInfo.firstName} ${customerInfo.lastName}</strong></p>
                    <p>${customerInfo.address}</p>
                    <p>${customerInfo.city}, ${customerInfo.state} ${customerInfo.zipCode}</p>
                    <p>${customerInfo.country}</p>
                </div>
            </div>

            ${cart?.items?.length ? `
            <div class="card">
                <h2>🛍️ Order Items</h2>
                <table class="items-table">
                    <thead>
                        <tr>
                            <th>Product</th>
                            <th style="text-align: center;">Qty</th>
                            <th style="text-align: right;">Unit Price</th>
                            <th style="text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${itemsList}
                    </tbody>
                </table>
                
                <div class="totals-section">
                    <div class="total-line">
                        <span>Subtotal</span>
                        <strong>$${cart.subtotal || '0.00'}</strong>
                    </div>
                    <div class="total-line">
                        <span>Shipping</span>
                        <strong>$20.00</strong>
                    </div>
                    <div class="total-line">
                        <span>Tax</span>
                        <strong>$${cart.taxTotal || '0.00'}</strong>
                    </div>
                    <div class="grand-total">
                        <span class="grand-total-label">Grand Total</span>
                        <span class="grand-total-amount">$${Number(cart.grandTotal) + 20 || amount}</span>
                    </div>
                </div>
            </div>
            ` : '<div class="card"><p style="color: #6b7280; text-align: center;">No item details available</p></div>'}
        </div>
        
        <div class="footer">
            <p><strong style="color: #ffffff;">Kico Jewellery</strong></p>
            <p>&copy; ${new Date().getFullYear()} All rights reserved.</p>
        </div>
    </div>
</body>
</html>
        `;

        const { data, error } = await resend.emails.send({
            from: process.env.EMAIL_FROM,
            to: process.env.STORE_OWNER_EMAIL,
            subject: `🔔 New Order #${orderId} - $${amount}`,
            html: emailHtml
        });

        if (error) {
            console.error("Error sending store owner email:", error);
            return { success: false, error };
        }

        console.log("Store owner email sent:", data);
        return { success: true, data };
    } catch (error) {
        console.error("Error in sendStoreOwnerNotification:", error);
        return { success: false, error };
    }
}