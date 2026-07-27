import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { PrismaProductRepository } from '@infra/database/repositories/prisma-product.repository';
import { prisma } from '@infra/database/prisma-client';
import { validateRequest } from '../middlewares/validate-request';
import { createProductSchema, updateProductSchema } from '@application/dtos/create-product.dto';

const controller = new ProductController(new PrismaProductRepository(prisma));

const router: Router = Router();

/**
 * @swagger
 * /products:
 *   post:
 *     summary: Cria um novo produto
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *     responses:
 *       201:
 *         description: Produto criado com sucesso
 */
router.post('/', validateRequest(createProductSchema), controller.create);


router.post('/', validateRequest(createProductSchema), controller.create);
/**
 * @swagger
 * /products:
 *   get:
 *     summary: Lista todos os produtos ativos
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: Retorna a lista de produtos
 */
// router.get('/', ...

/**
 * @swagger
 * /products/{id}:
 *   get:
 *     summary: Busca um produto pelo ID
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID único do produto
 *     responses:
 *       200:
 *         description: Produto encontrado
 *       404:
 *         description: Produto não encontrado
 */
// router.get('/:id', ...

router.get('/', controller.findAll);
router.get('/:id', controller.findById);
router.patch('/:id', validateRequest(updateProductSchema), controller.update);
router.delete('/:id', controller.deactivate);

export { router as productRoutes };
