import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { ValidationError } from '@domain/errors/validation-error';

export interface ProductProps {
    id: string;
    name: string;
    price: number;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export class Product {
    private constructor(private props: ProductProps) { }

    static create(props: { id: string; name: string; price: number }): Product {
        Product.assertValidPrice(props.price);

        const now = new Date();
        return new Product({
            ...props,
            active: true,
            createdAt: now,
            updatedAt: now,
        });
    }

    static restore(props: ProductProps): Product {
        return new Product(props);
    }

    private static assertValidPrice(price: number): void {
        if (price < 0) {
            throw new ValidationError('Product price cannot be negative');
        }
    }

    get id(): string {
        return this.props.id;
    }

    get name(): string {
        return this.props.name;
    }

    get price(): number {
        return this.props.price;
    }

    get active(): boolean {
        return this.props.active;
    }

    updatePrice(newPrice: number): void {
        Product.assertValidPrice(newPrice);
        this.props.price = newPrice;
        this.props.updatedAt = new Date();
    }

    rename(newName: string): void {
        const trimmed = newName.trim();
        if (trimmed.length === 0) {
            throw new ValidationError('Product name cannot be empty');
        }
        this.props.name = trimmed;
        this.props.updatedAt = new Date();
    }

    deactivate(): void {
        this.props.active = false;
        this.props.updatedAt = new Date();
    }

    activate(): void {
        this.props.active = true;
        this.props.updatedAt = new Date();
    }

    assertCanBeSold(): void {
        if (!this.props.active) {
            throw new InvalidStateError(`Product ${this.props.id} is inactive and cannot be sold`);
        }
    }

    toJSON(): ProductProps {
        return { ...this.props };
    }
}