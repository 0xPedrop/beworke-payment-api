import { OrderStatus } from '@domain/enums/order-status';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { OrderItem } from '@domain/entities/order-item';
import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { ValidationError } from '@domain/errors/validation-error';

export interface OrderProps {
    id: string;
    customerId: string;
    status: OrderStatus;
    totalAmount: number;
    items: OrderItem[];
    createdAt: Date;
    updatedAt: Date;
}

const TRANSACTION_RESULT_MAP: Partial<Record<TransactionStatus, OrderStatus>> = {
    [TransactionStatus.APPROVED]: OrderStatus.PAID,
    [TransactionStatus.DECLINED]: OrderStatus.PAYMENT_DECLINED,
};

export class Order {
    private constructor(private props: OrderProps) { }

    static create(props: {
        id: string;
        customerId: string;
        items: OrderItem[];
    }): Order {
        if (props.items.length === 0) {
            throw new ValidationError('Order must have at least one item');
        }

        const now = new Date();
        return new Order({
            id: props.id,
            customerId: props.customerId,
            status: OrderStatus.PENDING_PAYMENT,
            totalAmount: Order.calculateTotal(props.items),
            items: props.items,
            createdAt: now,
            updatedAt: now,
        });
    }

    static restore(props: OrderProps): Order {
        return new Order(props);
    }

    static calculateTotal(items: OrderItem[]): number {
        return items.reduce((sum, item) => sum + item.subtotal, 0);
    }

    get id(): string {
        return this.props.id;
    }

    get customerId(): string {
        return this.props.customerId;
    }

    get status(): OrderStatus {
        return this.props.status;
    }

    get totalAmount(): number {
        return this.props.totalAmount;
    }

    get items(): OrderItem[] {
        return this.props.items;
    }

    applyTransactionResult(transactionStatus: TransactionStatus): void {
        if (this.props.status !== OrderStatus.PENDING_PAYMENT) {
            throw new InvalidStateError(
                `Order ${this.props.id} is ${this.props.status}, cannot apply transaction result`,
            );
        }

        const newStatus = TRANSACTION_RESULT_MAP[transactionStatus];
        if (!newStatus) {
            throw new InvalidStateError(
                `Unexpected transaction status for order projection: ${transactionStatus}`,
            );
        }

        this.props.status = newStatus;
        this.props.updatedAt = new Date();
    }

    cancel(): void {
        if (this.props.status !== OrderStatus.PENDING_PAYMENT) {
            throw new InvalidStateError(
                `Order ${this.props.id} is ${this.props.status}, cannot be canceled`,
            );
        }
        this.props.status = OrderStatus.CANCELED;
        this.props.updatedAt = new Date();
    }

    isPending(): boolean {
        return this.props.status === OrderStatus.PENDING_PAYMENT;
    }

    toJSON(): OrderProps {
        return { ...this.props };
    }
}