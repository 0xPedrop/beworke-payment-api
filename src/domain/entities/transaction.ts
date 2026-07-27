import { TransactionStatus } from '@domain/enums/transaction-status';
import { PaymentMethod } from '@domain/enums/payment-method';
import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { ValidationError } from '@domain/errors/validation-error';

export interface TransactionProps {
    id: string;
    orderId: string;
    status: TransactionStatus;
    method: PaymentMethod;
    amount: number;
    gatewayTransactionId: string;
    createdAt: Date;
    updatedAt: Date;
}

const ALLOWED_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
    [TransactionStatus.PENDING]: [TransactionStatus.APPROVED, TransactionStatus.DECLINED],
    [TransactionStatus.APPROVED]: [],
    [TransactionStatus.DECLINED]: [],
};

export class Transaction {
    private constructor(private props: TransactionProps) { }

    static create(props: Omit<TransactionProps, 'status' | 'createdAt' | 'updatedAt'>): Transaction {
        if (props.amount <= 0) {
            throw new ValidationError('Transaction amount must be greater than zero');
        }

        const now = new Date();
        return new Transaction({
            ...props,
            status: TransactionStatus.PENDING,
            createdAt: now,
            updatedAt: now,
        });
    }

    static restore(props: TransactionProps): Transaction {
        return new Transaction(props);
    }

    get id(): string {
        return this.props.id;
    }

    get orderId(): string {
        return this.props.orderId;
    }

    get status(): TransactionStatus {
        return this.props.status;
    }

    get method(): PaymentMethod {
        return this.props.method;
    }

    get amount(): number {
        return this.props.amount;
    }

    get gatewayTransactionId(): string {
        return this.props.gatewayTransactionId;
    }

    canTransitionTo(newStatus: TransactionStatus): boolean {
        return ALLOWED_TRANSITIONS[this.props.status]?.includes(newStatus) ?? false;
    }

    isTerminal(): boolean {
        return this.props.status !== TransactionStatus.PENDING;
    }

    applyGatewayResult(newStatus: TransactionStatus): void {
        if (!this.canTransitionTo(newStatus)) {
            throw new InvalidStateError(
                `Transaction ${this.props.id} is ${this.props.status}, cannot transition to ${newStatus}`,
            );
        }

        this.props.status = newStatus;
        this.props.updatedAt = new Date();
    }

    toJSON(): TransactionProps {
        return { ...this.props };
    }
}