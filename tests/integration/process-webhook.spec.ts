import { createHmac, randomUUID } from 'node:crypto';
import { prismaTest, cleanDatabase } from '../helpers/prisma-test-client';
import { ProcessWebhookUseCase } from '@application/use-cases/process-webhook.use-case';
import { PrismaTransactionRepository } from '@infra/database/repositories/prisma-transaction.repository';
import { PrismaOrderRepository } from '@infra/database/repositories/prisma-order.repository';
import { PrismaWebhookEventRepository } from '@infra/database/repositories/prisma-webhook-event.repository';
import { PrismaUnitOfWork } from '@infra/database/prisma-unit-of-work';
import { HmacSignatureVerifier } from '@infra/gateway/hmac-signature-verifier';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { OrderStatus } from '@domain/enums/order-status';
import { WebhookOutcome } from '@domain/enums/webhook-outcome';

const TEST_SECRET = process.env.WEBHOOK_SECRET ?? 'test-secret-key';

function sign(body: string): string {
    return createHmac('sha256', TEST_SECRET).update(body, 'utf-8').digest('hex');
}

const useCase = new ProcessWebhookUseCase(
    new PrismaTransactionRepository(prismaTest),
    new PrismaOrderRepository(prismaTest),
    new PrismaWebhookEventRepository(prismaTest),
    new HmacSignatureVerifier(TEST_SECRET),
    new PrismaUnitOfWork(prismaTest),
);

async function seedPendingOrder() {
    const customer = await prismaTest.customer.create({
        data: { name: 'José Silva', email: 'jose@email.com', document: randomUUID().slice(0, 11) },
    });
    const product = await prismaTest.product.create({
        data: { name: 'Teclado', price: 100, active: true },
    });
    const order = await prismaTest.order.create({
        data: {
            customerId: customer.id,
            status: OrderStatus.PENDING_PAYMENT,
            totalAmount: 200,
            items: {
                create: [{ productId: product.id, quantity: 2, unitPrice: 100 }],
            },
        },
    });
    const transaction = await prismaTest.transaction.create({
        data: {
            orderId: order.id,
            status: TransactionStatus.PENDING,
            method: 'CARD',
            amount: 200,
            gatewayTransactionId: `gw-${randomUUID()}`,
        },
    });
    return { customer, product, order, transaction };
}

beforeAll(async () => {
    await prismaTest.$connect();
});

afterAll(async () => {
    await prismaTest.$disconnect();
});

beforeEach(async () => {
    await cleanDatabase();
});

describe('ProcessWebhookUseCase (integração)', () => {
    it('APPLIED — transiciona transaction e order corretamente', async () => {
        const { order, transaction } = await seedPendingOrder();
        const rawBody = JSON.stringify({
            gatewayTransactionId: transaction.gatewayTransactionId,
            status: TransactionStatus.APPROVED,
        });

        const result = await useCase.execute({ rawBody, signatureHeader: sign(rawBody) });

        expect(result.httpStatus).toBe(200);

        const updatedTx = await prismaTest.transaction.findUniqueOrThrow({
            where: { id: transaction.id },
        });
        const updatedOrder = await prismaTest.order.findUniqueOrThrow({ where: { id: order.id } });
        const event = await prismaTest.webhookEvent.findFirstOrThrow({
            where: { transactionId: transaction.id },
        });

        expect(updatedTx.status).toBe(TransactionStatus.APPROVED);
        expect(updatedOrder.status).toBe(OrderStatus.PAID);
        expect(event.outcome).toBe(WebhookOutcome.APPLIED);
    });

    it('IGNORED_DUPLICATE — dois webhooks concorrentes para o mesmo gatewayTransactionId', async () => {
        const { transaction } = await seedPendingOrder();
        const rawBody = JSON.stringify({
            gatewayTransactionId: transaction.gatewayTransactionId,
            status: TransactionStatus.APPROVED,
        });
        const signature = sign(rawBody);

        const [first, second] = await Promise.all([
            useCase.execute({ rawBody, signatureHeader: signature }),
            useCase.execute({ rawBody, signatureHeader: signature }),
        ]);

        expect(first.httpStatus).toBe(200);
        expect(second.httpStatus).toBe(200);

        const updatedTx = await prismaTest.transaction.findUniqueOrThrow({
            where: { id: transaction.id },
        });
        expect(updatedTx.status).toBe(TransactionStatus.APPROVED);

        const events = await prismaTest.webhookEvent.findMany({
            where: { transactionId: transaction.id },
            orderBy: { receivedAt: 'asc' },
        });

        expect(events).toHaveLength(2);
        const outcomes = events.map((e) => e.outcome).sort();
        expect(outcomes).toEqual([WebhookOutcome.APPLIED, WebhookOutcome.IGNORED_DUPLICATE].sort());
    });

    it('IGNORED_INVALID_STATE — reenvio sequencial após a transação já ter sido concluída', async () => {
        const { transaction } = await seedPendingOrder();
        const rawBody = JSON.stringify({
            gatewayTransactionId: transaction.gatewayTransactionId,
            status: TransactionStatus.APPROVED,
        });
        const signature = sign(rawBody);

        await useCase.execute({ rawBody, signatureHeader: signature });
        const second = await useCase.execute({ rawBody, signatureHeader: signature });

        expect(second.httpStatus).toBe(200);

        const events = await prismaTest.webhookEvent.findMany({
            where: { transactionId: transaction.id },
            orderBy: { receivedAt: 'asc' },
        });

        expect(events[0].outcome).toBe(WebhookOutcome.APPLIED);
        expect(events[1].outcome).toBe(WebhookOutcome.IGNORED_INVALID_STATE);
    });

    it('IGNORED_INVALID_STATE — DECLINED -> APPROVED é rejeitado', async () => {
        const { transaction } = await seedPendingOrder();

        const declineBody = JSON.stringify({
            gatewayTransactionId: transaction.gatewayTransactionId,
            status: TransactionStatus.DECLINED,
        });
        await useCase.execute({ rawBody: declineBody, signatureHeader: sign(declineBody) });

        const approveBody = JSON.stringify({
            gatewayTransactionId: transaction.gatewayTransactionId,
            status: TransactionStatus.APPROVED,
        });
        const result = await useCase.execute({
            rawBody: approveBody,
            signatureHeader: sign(approveBody),
        });

        expect(result.httpStatus).toBe(200);

        const updatedTx = await prismaTest.transaction.findUniqueOrThrow({
            where: { id: transaction.id },
        });
        expect(updatedTx.status).toBe(TransactionStatus.DECLINED);

        const events = await prismaTest.webhookEvent.findMany({
            where: { transactionId: transaction.id },
            orderBy: { receivedAt: 'asc' },
        });
        expect(events[1].outcome).toBe(WebhookOutcome.IGNORED_INVALID_STATE);
    });

    it('REJECTED_SIGNATURE — HMAC inválido', async () => {
        const { transaction } = await seedPendingOrder();
        const rawBody = JSON.stringify({
            gatewayTransactionId: transaction.gatewayTransactionId,
            status: TransactionStatus.APPROVED,
        });

        await expect(
            useCase.execute({ rawBody, signatureHeader: 'assinatura-forjada' }),
        ).rejects.toThrow();

        const updatedTx = await prismaTest.transaction.findUniqueOrThrow({
            where: { id: transaction.id },
        });
        expect(updatedTx.status).toBe(TransactionStatus.PENDING);

        const event = await prismaTest.webhookEvent.findFirstOrThrow({
            where: { gatewayTransactionId: 'unknown' },
        });
        expect(event.outcome).toBe(WebhookOutcome.REJECTED_SIGNATURE);
        expect(event.signatureValid).toBe(false);
    });

    it('IGNORED_UNKNOWN_TRANSACTION — gatewayTransactionId inexistente', async () => {
        const rawBody = JSON.stringify({
            gatewayTransactionId: 'gw-nao-existe',
            status: TransactionStatus.APPROVED,
        });

        const result = await useCase.execute({ rawBody, signatureHeader: sign(rawBody) });

        expect(result.httpStatus).toBe(200);

        const event = await prismaTest.webhookEvent.findFirstOrThrow({
            where: { gatewayTransactionId: 'gw-nao-existe' },
        });
        expect(event.outcome).toBe(WebhookOutcome.IGNORED_UNKNOWN_TRANSACTION);
    });
});