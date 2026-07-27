import { z } from 'zod';
import { PaymentMethod } from '@domain/enums/payment-method';

export const createOrderSchema = z.object({
    customer: z.object({
        name: z.string().min(1, 'Customer name is required'),
        email: z.string().email(),
        document: z.string().min(11, 'Document must be at least 11 digits'),
    }),
    items: z.array(
        z.object({
            productId: z.string().uuid(),
            quantity: z.number().int().positive('Quantity must be greater than 0'),
        })
    ).min(1, 'At least one item is required'),
    payment: z.object({
        method: z.nativeEnum(PaymentMethod),
    }),
});
