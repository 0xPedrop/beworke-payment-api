import { createHmac } from 'node:crypto';
import { HmacSignatureVerifier } from '@infra/gateway/hmac-signature-verifier';

const SECRET = 'test-secret-key';

function sign(body: string, secret = SECRET): string {
    return createHmac('sha256', secret).update(body, 'utf-8').digest('hex');
}

describe('HmacSignatureVerifier', () => {
    const verifier = new HmacSignatureVerifier(SECRET);

    it('aceita uma assinatura válida', () => {
        const body = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'APPROVED' });
        const signature = sign(body);
        expect(verifier.verify(body, signature)).toBe(true);
    });

    it('rejeita assinatura calculada com secret diferente', () => {
        const body = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'APPROVED' });
        const wrongSignature = sign(body, 'outro-secret');
        expect(verifier.verify(body, wrongSignature)).toBe(false);
    });

    it('rejeita se o body foi alterado após assinado', () => {
        const originalBody = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'APPROVED' });
        const signature = sign(originalBody);
        const tamperedBody = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'DECLINED' });

        expect(verifier.verify(tamperedBody, signature)).toBe(false);
    });

    it('rejeita header de assinatura vazio', () => {
        const body = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'APPROVED' });
        expect(verifier.verify(body, '')).toBe(false);
    });

    it('rejeita assinatura com tamanho diferente do esperado', () => {
        const body = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'APPROVED' });
        expect(verifier.verify(body, 'abc123')).toBe(false);
    });

    it('rejeita assinatura com caracteres não-hexadecimais', () => {
        const body = JSON.stringify({ gatewayTransactionId: 'gw-1', status: 'APPROVED' });
        const validSignature = sign(body);
        const invalidHex = 'z'.repeat(validSignature.length);
        expect(verifier.verify(body, invalidHex)).toBe(false);
    });
});