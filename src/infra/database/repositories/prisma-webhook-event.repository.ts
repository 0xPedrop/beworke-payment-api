import { PrismaClient, Prisma } from '@prisma/client';
import {
    WebhookEventRepository,
    CreateWebhookEventInput,
} from '@application/interfaces/webhook-event-repository';
import { TransactionContext } from '@application/interfaces/unit-of-work';

export class PrismaWebhookEventRepository implements WebhookEventRepository {
    constructor(private readonly prisma: PrismaClient) { }

    async create(input: CreateWebhookEventInput, ctx?: TransactionContext): Promise<void> {
        const client = (ctx as Prisma.TransactionClient) ?? this.prisma;

        await client.webhookEvent.create({
            data: {
                transactionId: input.transactionId ?? null,
                gatewayTransactionId: input.gatewayTransactionId,
                signature: input.signature,
                signatureValid: input.signatureValid,
                payload: input.payload,
                outcome: input.outcome,
            },
        });
    }
}