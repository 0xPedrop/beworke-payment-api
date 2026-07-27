import { Order } from '@domain/entities/order';
import { OrderStatus } from '@domain/enums/order-status';
import { TransactionContext } from './unit-of-work';

export interface OrderRepository {
    create(order: Order, ctx?: TransactionContext): Promise<void>;
    findById(id: string, ctx?: TransactionContext): Promise<Order | null>;
    updateStatus(id: string, status: OrderStatus, ctx: TransactionContext): Promise<void>;
}