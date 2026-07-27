import { OrderRepository } from '@application/interfaces/order-repository';
import { TransactionRepository } from '@application/interfaces/transaction-repository';
import { ProductRepository } from '@application/interfaces/product-repository';
import { CustomerRepository } from '@application/interfaces/customer-repository';
import { PaymentGateway } from '@application/interfaces/payment-gateway';
import { UnitOfWork } from '@application/interfaces/unit-of-work';
import { Order } from '@domain/entities/order';
import { OrderItem } from '@domain/entities/order-item';
import { Transaction } from '@domain/entities/transaction';
import { Customer } from '@domain/entities/customer';
import { PaymentMethod } from '@domain/enums/payment-method';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { randomUUID } from 'node:crypto';
import { NotFoundError } from '@domain/errors/not-found-error';
import { ConflictError } from '@domain/errors/conflict-error';

export interface CreateOrderInput {
    customer: { name: string; email: string; document: string };
    items: { productId: string; quantity: number }[];
    payment: { method: PaymentMethod };
}

export class CreateOrderUseCase {
    constructor(
        private readonly customerRepo: CustomerRepository,
        private readonly orderRepo: OrderRepository,
        private readonly transactionRepo: TransactionRepository,
        private readonly productRepo: ProductRepository,
        private readonly paymentGateway: PaymentGateway,
        private readonly uow: UnitOfWork
    ) { }

    async execute(input: CreateOrderInput) {
        let customer = await this.customerRepo.findByDocument(input.customer.document);
        let isNewCustomer = false;

        if (!customer) {
            customer = Customer.create({
                id: randomUUID(),
                name: input.customer.name,
                email: input.customer.email,
                document: input.customer.document,
            });
            isNewCustomer = true;
        } else {
            if (customer.email !== input.customer.email || customer.name !== input.customer.name) {
                throw new ConflictError('Invalid name or email for the provided document.');
            }
        }

        const orderItems: OrderItem[] = [];
        for (const itemInput of input.items) {
            const product = await this.productRepo.findById(itemInput.productId);
            if (!product) throw new NotFoundError(`Product ${itemInput.productId} not found`);

            product.assertCanBeSold();

            orderItems.push(OrderItem.create({
                productId: product.id,
                quantity: itemInput.quantity,
                unitPrice: product.price,
            }));
        }

        const order = Order.create({
            id: randomUUID(),
            customerId: customer.id,
            items: orderItems,
        });

        const transaction = Transaction.create({
            id: randomUUID(),
            orderId: order.id,
            method: input.payment.method,
            amount: order.totalAmount,
            gatewayTransactionId: `gw-${randomUUID()}`,
        });

        const gatewayStatus = await this.paymentGateway.processPayment({
            gatewayTransactionId: transaction.gatewayTransactionId,
            amount: transaction.amount,
            method: transaction.method,
        });

        if (gatewayStatus !== TransactionStatus.PENDING) {
            transaction.applyGatewayResult(gatewayStatus);
            order.applyTransactionResult(gatewayStatus);
        }

        await this.uow.run(async (ctx) => {
            if (isNewCustomer) {
                await this.customerRepo.create(customer!, ctx);
            }
            await this.orderRepo.create(order, ctx);
            await this.transactionRepo.create(transaction, ctx);
        });

        return {
            order: order.toJSON(),
            transaction: transaction.toJSON(),
        };
    }
}
