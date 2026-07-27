import { Router } from 'express';
import express from 'express';
import { WebhookController } from '../controllers/webhook.controller';
import { ProcessWebhookUseCase } from '@application/use-cases/process-webhook.use-case';
import { PrismaTransactionRepository } from '@infra/database/repositories/prisma-transaction.repository';
import { PrismaOrderRepository } from '@infra/database/repositories/prisma-order.repository';
import { PrismaWebhookEventRepository } from '@infra/database/repositories/prisma-webhook-event.repository';
import { PrismaUnitOfWork } from '@infra/database/prisma-unit-of-work';
import { prisma } from '@infra/database/prisma-client';
import { env } from '@config/env';
import { HmacSignatureVerifier } from '@infra/gateway/hmac-signature-verifier'; // IMPORTA AQUI

const transactionRepo = new PrismaTransactionRepository(prisma);
const orderRepo = new PrismaOrderRepository(prisma);
const webhookEventRepo = new PrismaWebhookEventRepository(prisma);
const uow = new PrismaUnitOfWork(prisma);

const signatureVerifier = new HmacSignatureVerifier(env.WEBHOOK_SECRET);

const useCase = new ProcessWebhookUseCase(
    transactionRepo,
    orderRepo,
    webhookEventRepo,
    signatureVerifier,
    uow
);

const controller = new WebhookController(useCase);
const router: Router = Router();

/**
 * @swagger
 * /webhooks/payment:
 *   post:
 *     summary: Recebe as atualizações de status de pagamento do Gateway
 *     tags: [Webhooks]
 *     parameters:
 *       - in: header
 *         name: x-webhook-signature
 *         required: true
 *         schema:
 *           type: string
 *         description: Hash HMAC SHA256 gerado pelo Gateway para provar a autenticidade do payload
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               gatewayTransactionId:
 *                 type: string
 *                 example: gw-123456789
 *               status:
 *                 type: string
 *                 enum: [APPROVED, DECLINED]
 *                 example: APPROVED
 *     responses:
 *       200:
 *         description: Webhook processado (ou ignorado via idempotência)
 *       401:
 *         description: Assinatura de Webhook inválida
 */


router.post('/payment', express.raw({ type: 'application/json' }), controller.handle);

export { router as webhookRoutes };
