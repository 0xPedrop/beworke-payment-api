import { z } from 'zod';

export const createProductSchema = z.object({
    name: z.string().min(1, 'Product name is required'),
    price: z.number().nonnegative('Price cannot be negative'),
});

export const updateProductSchema = z.object({
    name: z.string().min(1).optional(),
    price: z.number().nonnegative().optional(),
});

export type CreateProductDTO = z.infer<typeof createProductSchema>;
export type UpdateProductDTO = z.infer<typeof updateProductSchema>;
