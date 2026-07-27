import { z } from 'zod';
import { TransactionStatus } from '@domain/enums/transaction-status';

export const webhookPayloadSchema = z
    .object({
        gatewayTransactionId: z.string().min(1),
        status: z.nativeEnum(TransactionStatus).refine((s) => s !== TransactionStatus.PENDING, {
            message: 'Webhook cannot report PENDING as a final status',
        }),
    })
    .strict();

export type WebhookPayloadDto = z.infer<typeof webhookPayloadSchema>;