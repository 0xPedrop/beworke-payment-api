import { Router } from 'express';
import { OrderController } from '../controllers/order.controller';
import { CreateOrderUseCase } from '@application/use-cases/create-order.use-case';
import { PrismaCustomerRepository } from '@infra/database/repositories/prisma-customer.repository';
import { PrismaOrderRepository } from '@infra/database/repositories/prisma-order.repository';
import { PrismaTransactionRepository } from '@infra/database/repositories/prisma-transaction.repository';
import { PrismaProductRepository } from '@infra/database/repositories/prisma-product.repository';
import { PrismaUnitOfWork } from '@infra/database/prisma-unit-of-work';
import { SimulatedPaymentGateway } from '@infra/gateway/simulated-payment.gateway';
import { prisma } from '@infra/database/prisma-client';
import { validateRequest } from '../middlewares/validate-request';
import { createOrderSchema } from '@application/dtos/create-order.dto';

const customerRepo = new PrismaCustomerRepository(prisma);
const orderRepo = new PrismaOrderRepository(prisma);
const transactionRepo = new PrismaTransactionRepository(prisma);
const productRepo = new PrismaProductRepository(prisma);
const uow = new PrismaUnitOfWork(prisma);
const paymentGateway = new SimulatedPaymentGateway();

const useCase = new CreateOrderUseCase(
    customerRepo,
    orderRepo,
    transactionRepo,
    productRepo,
    paymentGateway,
    uow
);

const controller = new OrderController(useCase);
const router: Router = Router();

/**
 * @swagger
 * /orders:
 *   post:
 *     summary: Cria um novo pedido e inicia a transação
 *     tags: [Orders]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               customer:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                     example: Pedro Paulo
 *                   email:
 *                     type: string
 *                     example: pedro@email.com
 *                   document:
 *                     type: string
 *                     example: 09876543211
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     productId:
 *                       type: string
 *                       format: uuid
 *                     quantity:
 *                       type: integer
 *                       example: 1
 *               payment:
 *                 type: object
 *                 properties:
 *                   method:
 *                     type: string
 *                     enum: [PIX, BOLETO, CARD]
 *                     example: CARD
 *     responses:
 *       201:
 *         description: Pedido criado com status PENDING
 *       400:
 *         description: Erro de validação nos dados enviados
 *       409:
 *         description: Dados do cliente conflitantes (Prevenção de Spoofing)
 */


router.post('/', validateRequest(createOrderSchema), controller.create);

export { router as orderRoutes };
