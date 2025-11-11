import crypto from "crypto";

export class FygaroWebhookValidator {
    constructor(options = {}) {
        this.secrets = options.secrets || [];
        this.maxAge = options.maxAge || 300; // 5 minutes default
    }

    verifySignature(sigHeader, rawBody) {
        if (!sigHeader || !rawBody) {
            return false;
        }

        try {
            // Parse signature header: "t=timestamp,v1=signature"
            const parts = sigHeader.split(",");
            const timestamp = parts.find(p => p.startsWith("t="))?.split("=")[1];
            const signature = parts.find(p => p.startsWith("v1="))?.split("=")[1];

            if (!timestamp || !signature) {
                console.error("Invalid signature header format");
                return false;
            }

            // Check timestamp age
            const now = Math.floor(Date.now() / 1000);
            const age = now - parseInt(timestamp);
            if (age > this.maxAge) {
                console.error("Webhook timestamp too old:", age, "seconds");
                return false;
            }

            // Verify signature with each secret
            const payload = `${timestamp}.${rawBody.toString()}`;
            
            for (const secret of this.secrets) {
                const expectedSignature = crypto
                    .createHmac("sha256", secret)
                    .update(payload)
                    .digest("hex");

                if (crypto.timingSafeEqual(
                    Buffer.from(signature),
                    Buffer.from(expectedSignature)
                )) {
                    return true;
                }
            }

            console.error("Signature verification failed");
            return false;
        } catch (error) {
            console.error("Error verifying signature:", error);
            return false;
        }
    }
}
