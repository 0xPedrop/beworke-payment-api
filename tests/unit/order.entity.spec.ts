import { Order } from '@domain/entities/order';
import { OrderItem } from '@domain/entities/order-item';
import { OrderStatus } from '@domain/enums/order-status';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { ValidationError } from '@domain/errors/validation-error';

function makeItem(overrides?: Partial<{ quantity: number; unitPrice: number }>) {
    return OrderItem.create({
        productId: 'prod-1',
        quantity: overrides?.quantity ?? 2,
        unitPrice: overrides?.unitPrice ?? 50,
    });
}

function makeOrder(items = [makeItem()]) {
    return Order.create({ id: 'order-1', customerId: 'customer-1', items });
}

describe('Order entity', () => {
    describe('criação e cálculo de total', () => {
        it('nasce sempre como PENDING_PAYMENT', () => {
            const order = makeOrder();
            expect(order.status).toBe(OrderStatus.PENDING_PAYMENT);
        });

        it('não permite pedido sem nenhum item', () => {
            expect(() => makeOrder([])).toThrow(ValidationError);
        });

        it('calcula o total como soma de unitPrice × quantity de cada item', () => {
            const items = [
                makeItem({ quantity: 2, unitPrice: 50 }),
                makeItem({ quantity: 1, unitPrice: 30 }),
            ];
            const order = makeOrder(items);
            expect(order.totalAmount).toBe(130);
        });
    });

    describe('OrderItem — regras de item', () => {
        it('não permite quantidade menor que 1', () => {
            expect(() => makeItem({ quantity: 0 })).toThrow(ValidationError);
        });

        it('não permite unitPrice negativo', () => {
            expect(() => makeItem({ unitPrice: -1 })).toThrow(ValidationError);
        });
    });

    describe('applyTransactionResult', () => {
        it('vira PAID quando a transação é APPROVED', () => {
            const order = makeOrder();
            order.applyTransactionResult(TransactionStatus.APPROVED);
            expect(order.status).toBe(OrderStatus.PAID);
        });

        it('vira PAYMENT_DECLINED quando a transação é DECLINED', () => {
            const order = makeOrder();
            order.applyTransactionResult(TransactionStatus.DECLINED);
            expect(order.status).toBe(OrderStatus.PAYMENT_DECLINED);
        });

        it('lança erro se a transação ainda está PENDING', () => {
            const order = makeOrder();
            expect(() => order.applyTransactionResult(TransactionStatus.PENDING)).toThrow(
                InvalidStateError,
            );
        });

        it('lança erro se o pedido já não está mais PENDING_PAYMENT (evita reprocessamento)', () => {
            const order = makeOrder();
            order.applyTransactionResult(TransactionStatus.APPROVED);

            expect(() => order.applyTransactionResult(TransactionStatus.DECLINED)).toThrow(
                InvalidStateError,
            );
            expect(order.status).toBe(OrderStatus.PAID);
        });
    });

    describe('cancel', () => {
        it('cancela um pedido pendente', () => {
            const order = makeOrder();
            order.cancel();
            expect(order.status).toBe(OrderStatus.CANCELED);
        });

        it('não permite cancelar um pedido já pago', () => {
            const order = makeOrder();
            order.applyTransactionResult(TransactionStatus.APPROVED);
            expect(() => order.cancel()).toThrow(InvalidStateError);
        });
    });
});