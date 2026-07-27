import { Transaction } from '@domain/entities/transaction';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { PaymentMethod } from '@domain/enums/payment-method';
import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { ValidationError } from '@domain/errors/validation-error';

function makeTransaction(overrides?: Partial<{ amount: number }>) {
    return Transaction.create({
        id: 'tx-1',
        orderId: 'order-1',
        method: PaymentMethod.CARD,
        amount: overrides?.amount ?? 100,
        gatewayTransactionId: 'gw-123',
    });
}

describe('Transaction entity', () => {
    it('cria uma transação nova sempre com status PENDING', () => {
        const tx = makeTransaction();
        expect(tx.status).toBe(TransactionStatus.PENDING);
    });

    it('não permite criar transação com valor zero ou negativo', () => {
        expect(() => makeTransaction({ amount: 0 })).toThrow(ValidationError);
        expect(() => makeTransaction({ amount: -10 })).toThrow(ValidationError);
    });

    it.each([
        [TransactionStatus.PENDING, TransactionStatus.APPROVED, true],
        [TransactionStatus.PENDING, TransactionStatus.DECLINED, true],
        [TransactionStatus.APPROVED, TransactionStatus.DECLINED, false],
        [TransactionStatus.DECLINED, TransactionStatus.APPROVED, false],
        [TransactionStatus.APPROVED, TransactionStatus.APPROVED, false],
    ])('canTransitionTo: de %s para %s deveria ser %s', (from, to, expected) => {
        const tx = makeTransaction();
        if (from !== TransactionStatus.PENDING) {
            tx.applyGatewayResult(from);
        }
        expect(tx.canTransitionTo(to)).toBe(expected);
    });

    it('aplica a transição de PENDING para APPROVED corretamente', () => {
        const tx = makeTransaction();
        tx.applyGatewayResult(TransactionStatus.APPROVED);
        expect(tx.status).toBe(TransactionStatus.APPROVED);
        expect(tx.isTerminal()).toBe(true);
    });

    it('lança InvalidStateError ao tentar transicionar um estado terminal', () => {
        const tx = makeTransaction();
        tx.applyGatewayResult(TransactionStatus.DECLINED);

        expect(() => tx.applyGatewayResult(TransactionStatus.APPROVED)).toThrow(InvalidStateError);
        expect(tx.status).toBe(TransactionStatus.DECLINED);
    });

    it('PENDING não é terminal', () => {
        const tx = makeTransaction();
        expect(tx.isTerminal()).toBe(false);
    });
});