import { ValidationError } from '@domain/errors/validation-error';

export interface OrderItemProps {
    id?: string;
    productId: string;
    quantity: number;
    unitPrice: number;
}

export class OrderItem {
    private constructor(private props: OrderItemProps) { }

    static create(props: OrderItemProps): OrderItem {
        if (props.quantity < 1) {
            throw new ValidationError('Item quantity must be at least 1');
        }
        if (props.unitPrice < 0) {
            throw new ValidationError('Item unit price cannot be negative');
        }
        return new OrderItem(props);
    }

    get productId(): string {
        return this.props.productId;
    }

    get quantity(): number {
        return this.props.quantity;
    }

    get unitPrice(): number {
        return this.props.unitPrice;
    }

    get subtotal(): number {
        return this.props.quantity * this.props.unitPrice;
    }

    toJSON(): OrderItemProps {
        return { ...this.props };
    }
}