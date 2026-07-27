import { CreateOrderUseCase } from '@application/use-cases/create-order.use-case';
import { Customer } from '@domain/entities/customer';
import { Product } from '@domain/entities/product';
import { ConflictError } from '@domain/errors/conflict-error';
import { PaymentMethod } from '@domain/enums/payment-method';
import { OrderRepository } from '@application/interfaces/order-repository';
import { CustomerRepository } from '@application/interfaces/customer-repository';
import { ProductRepository } from '@application/interfaces/product-repository';
import { TransactionRepository } from '@application/interfaces/transaction-repository';
import { PaymentGateway } from '@application/interfaces/payment-gateway';
import { UnitOfWork } from '@application/interfaces/unit-of-work';

describe('CreateOrderUseCase', () => {
    let useCase: CreateOrderUseCase;
    let customerRepo: jest.Mocked<CustomerRepository>;
    let productRepo: jest.Mocked<ProductRepository>;
    let orderRepo: jest.Mocked<OrderRepository>;
    let transactionRepo: jest.Mocked<TransactionRepository>;
    let paymentGateway: jest.Mocked<PaymentGateway>;
    let uow: jest.Mocked<UnitOfWork>;

    beforeEach(() => {
        customerRepo = {
            findByDocument: jest.fn(),
        } as unknown as jest.Mocked<CustomerRepository>;

        productRepo = {
            findById: jest.fn(),
        } as unknown as jest.Mocked<ProductRepository>;

        orderRepo = {} as unknown as jest.Mocked<OrderRepository>;

        transactionRepo = {} as unknown as jest.Mocked<TransactionRepository>;

        paymentGateway = {
            processPayment: jest.fn(),
        } as unknown as jest.Mocked<PaymentGateway>;

        uow = {
            execute: jest.fn(async (callback) => await callback()),
        } as unknown as jest.Mocked<UnitOfWork>;

        useCase = new CreateOrderUseCase(
            customerRepo,
            orderRepo,
            transactionRepo,
            productRepo,
            paymentGateway,
            uow,
        );
    });

    it('bloqueia com 409 ConflictError se o email ou nome divergir de um document já cadastrado', async () => {
        const existingCustomer = Customer.create({
            id: 'customer-1',
            name: 'Nome Original',
            email: 'original@email.com',
            document: '12345678901',
        });
        customerRepo.findByDocument.mockResolvedValue(existingCustomer);

        productRepo.findById.mockResolvedValue(
            Product.create({ id: 'prod-1', name: 'Teste', price: 100 })
        );

        const input = {
            customer: {
                name: 'Nome Fraude',
                email: 'original@email.com',
                document: '12345678901',
            },
            items: [{ productId: 'prod-1', quantity: 1 }],
            payment: { method: PaymentMethod.CARD },
        };

        await expect(useCase.execute(input)).rejects.toThrow(ConflictError);
    });
});
