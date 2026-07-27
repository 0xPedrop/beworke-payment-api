import { TransactionStatus } from '@domain/enums/transaction-status';
import { WebhookOutcome } from '@domain/enums/webhook-outcome';
import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { UnauthorizedError } from '@domain/errors/unauthorized-error';
import { webhookPayloadSchema } from '@application/dtos/webhook-payload.dto';
import { TransactionRepository } from '@application/interfaces/transaction-repository';
import { OrderRepository } from '@application/interfaces/order-repository';
import { WebhookEventRepository } from '@application/interfaces/webhook-event-repository';
import { WebhookSignatureVerifier } from '@application/interfaces/webhook-signature-verifier';
import { UnitOfWork } from '@application/interfaces/unit-of-work';

export interface ProcessWebhookInput {
    rawBody: string;
    signatureHeader: string;
}

export interface ProcessWebhookResult {
    httpStatus: number;
}

export class ProcessWebhookUseCase {
    constructor(
        private readonly transactionRepository: TransactionRepository,
        private readonly orderRepository: OrderRepository,
        private readonly webhookEventRepository: WebhookEventRepository,
        private readonly signatureVerifier: WebhookSignatureVerifier,
        private readonly unitOfWork: UnitOfWork,
    ) { }

    async execute({ rawBody, signatureHeader }: ProcessWebhookInput): Promise<ProcessWebhookResult> {

        const signatureValid = this.signatureVerifier.verify(rawBody, signatureHeader);

        if (!signatureValid) {
            await this.webhookEventRepository.create({
                gatewayTransactionId: 'unknown',
                signature: signatureHeader,
                signatureValid: false,
                payload: rawBody,
                outcome: WebhookOutcome.REJECTED_SIGNATURE,
            });
            throw new UnauthorizedError('Invalid webhook signature');
        }

        const payload = webhookPayloadSchema.parse(JSON.parse(rawBody));

        const transaction = await this.transactionRepository.findByGatewayTransactionId(
            payload.gatewayTransactionId,
        );

        if (!transaction) {
            await this.webhookEventRepository.create({
                gatewayTransactionId: payload.gatewayTransactionId,
                signature: signatureHeader,
                signatureValid: true,
                payload: rawBody,
                outcome: WebhookOutcome.IGNORED_UNKNOWN_TRANSACTION,
            });
            return { httpStatus: 200 };
        }

        try {
            await this.unitOfWork.run(async (ctx) => {
                transaction.applyGatewayResult(payload.status);

                const { updated } = await this.transactionRepository.updateStatusIfPending(
                    transaction.id,
                    payload.status,
                    ctx,
                );

                if (!updated) {
                    await this.webhookEventRepository.create(
                        {
                            transactionId: transaction.id,
                            gatewayTransactionId: payload.gatewayTransactionId,
                            signature: signatureHeader,
                            signatureValid: true,
                            payload: rawBody,
                            outcome: WebhookOutcome.IGNORED_DUPLICATE,
                        },
                        ctx,
                    );
                } else {
                    const order = await this.orderRepository.findById(transaction.orderId, ctx);
                    if (!order) {
                        throw new InvalidStateError(`Order ${transaction.orderId} not found for transaction`);
                    }

                    order.applyTransactionResult(payload.status);
                    await this.orderRepository.updateStatus(order.id, order.status, ctx);

                    await this.webhookEventRepository.create(
                        {
                            transactionId: transaction.id,
                            gatewayTransactionId: payload.gatewayTransactionId,
                            signature: signatureHeader,
                            signatureValid: true,
                            payload: rawBody,
                            outcome: WebhookOutcome.APPLIED,
                        },
                        ctx,
                    );
                }
            });
        } catch (error) {
            if (error instanceof InvalidStateError) {
                await this.webhookEventRepository.create({
                    transactionId: transaction.id,
                    gatewayTransactionId: payload.gatewayTransactionId,
                    signature: signatureHeader,
                    signatureValid: true,
                    payload: rawBody,
                    outcome: WebhookOutcome.IGNORED_INVALID_STATE,
                });
            } else {
                throw error;
            }
        }

        return { httpStatus: 200 };
    }
}