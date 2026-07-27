import { WebhookOutcome } from '@domain/enums/webhook-outcome';
import { TransactionContext } from './unit-of-work';

export interface CreateWebhookEventInput {
    transactionId?: string | null;
    gatewayTransactionId: string;
    signature: string;
    signatureValid: boolean;
    payload: string;
    outcome: WebhookOutcome;
}

export interface WebhookEventRepository {
    create(input: CreateWebhookEventInput, ctx?: TransactionContext): Promise<void>;
}