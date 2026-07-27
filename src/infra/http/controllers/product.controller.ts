import { Request, Response } from 'express';
import { ProductRepository } from '@application/interfaces/product-repository';
import { Product } from '@domain/entities/product';
import { NotFoundError } from '@domain/errors/not-found-error';
import { randomUUID } from 'node:crypto';

export class ProductController {
    constructor(private readonly productRepo: ProductRepository) { }

    create = async (req: Request, res: Response): Promise<void> => {
        const product = Product.create({
            id: randomUUID(),
            name: req.body.name,
            price: req.body.price,
        });

        const saved = await this.productRepo.create(product);
        res.status(201).json(saved.toJSON());
    };

    findAll = async (_req: Request, res: Response): Promise<void> => {
        const products = await this.productRepo.findAll();
        res.json(products.map(p => p.toJSON()));
    };

    findById = async (req: Request, res: Response): Promise<void> => {
        const product = await this.productRepo.findById(req.params.id as string);
        if (!product) throw new NotFoundError('Product not found');
        res.json(product.toJSON());
    };

    update = async (req: Request, res: Response): Promise<void> => {
        const product = await this.productRepo.findById(req.params.id as string);
        if (!product) throw new NotFoundError('Product not found');

        if (req.body.name) product.rename(req.body.name);
        if (req.body.price !== undefined) product.updatePrice(req.body.price);

        await this.productRepo.update(product);
        res.json(product.toJSON());
    };

    deactivate = async (req: Request, res: Response): Promise<void> => {
        const product = await this.productRepo.findById(req.params.id as string);
        if (!product) throw new NotFoundError('Product not found');

        product.deactivate();
        await this.productRepo.update(product);
        res.status(204).send();
    };
}
