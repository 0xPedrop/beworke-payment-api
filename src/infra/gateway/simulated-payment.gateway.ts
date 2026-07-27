import { PaymentGateway, ProcessPaymentInput } from '@application/interfaces/payment-gateway';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { env } from '@config/env';
import { createHmac } from 'crypto';
import { logger } from '@infra/logger/logger';

export class SimulatedPaymentGateway implements PaymentGateway {
    async processPayment(input: ProcessPaymentInput): Promise<TransactionStatus> {

        if (input.method === 'PIX') {
            return TransactionStatus.APPROVED;
        }

        if (input.amount < 50) {
            return TransactionStatus.DECLINED;
        }

        this.scheduleWebhook(input.gatewayTransactionId);

        return TransactionStatus.PENDING;
    }

    private scheduleWebhook(gatewayTransactionId: string) {
        setTimeout(async () => {
            try {
                const status = Math.random() > 0.2 ? TransactionStatus.APPROVED : TransactionStatus.DECLINED;

                const payload = JSON.stringify({
                    gatewayTransactionId,
                    status,
                });

                const signature = createHmac('sha256', env.WEBHOOK_SECRET)
                    .update(payload, 'utf-8')
                    .digest('hex');

                logger.info(`[Mock Gateway] Enviando webhook para ${gatewayTransactionId} com status ${status}...`);

                await fetch(`http://localhost:${env.PORT}/webhooks/payment`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-webhook-signature': signature,
                    },
                    body: payload,
                });
            } catch (err) {
                logger.error(err, '[Mock Gateway] Falha ao enviar webhook');
            }
        }, 5000);
    }
}
