import { createHmac, timingSafeEqual } from 'node:crypto';
import { WebhookSignatureVerifier } from '@application/interfaces/webhook-signature-verifier';

export class HmacSignatureVerifier implements WebhookSignatureVerifier {
    constructor(private readonly secret: string) { }

    verify(rawBody: string, signatureHeader: string): boolean {
        if (!signatureHeader) {
            return false;
        }

        const expectedSignature = this.computeSignature(rawBody);

        const expectedBuffer = Buffer.from(expectedSignature, 'hex');
        const receivedBuffer = Buffer.from(signatureHeader, 'hex');

        if (expectedBuffer.length !== receivedBuffer.length) {
            return false;
        }

        return timingSafeEqual(expectedBuffer, receivedBuffer);
    }

    private computeSignature(rawBody: string): string {
        return createHmac('sha256', this.secret).update(rawBody, 'utf-8').digest('hex');
    }
}