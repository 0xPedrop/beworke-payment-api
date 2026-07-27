import { Request, Response } from 'express';
import { CreateOrderUseCase } from '@application/use-cases/create-order.use-case';

export class OrderController {
    constructor(private readonly createOrderUseCase: CreateOrderUseCase) { }

    create = async (req: Request, res: Response): Promise<void> => {
        const result = await this.createOrderUseCase.execute(req.body);
        res.status(201).json(result);
    };
}
