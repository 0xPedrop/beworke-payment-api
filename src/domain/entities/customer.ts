import { ValidationError } from '@domain/errors/validation-error';

export interface CustomerProps {
    id: string;
    name: string;
    email: string;
    document: string;
    createdAt: Date;
}

const DOCUMENT_DIGITS_ONLY = /^\d{11}$/;

export class Customer {
    private constructor(private props: CustomerProps) { }

    static create(props: Omit<CustomerProps, 'createdAt'>): Customer {
        const name = props.name.trim();
        const document = props.document.replace(/\D/g, '');

        if (name.length === 0) {
            throw new ValidationError('Customer name cannot be empty');
        }
        if (!DOCUMENT_DIGITS_ONLY.test(document)) {
            throw new ValidationError('Customer document must be 11 digits (CPF format)');
        }

        return new Customer({
            ...props,
            name,
            document,
            createdAt: new Date(),
        });
    }

    static restore(props: CustomerProps): Customer {
        return new Customer(props);
    }

    get id(): string {
        return this.props.id;
    }

    get name(): string {
        return this.props.name;
    }

    get email(): string {
        return this.props.email;
    }

    get document(): string {
        return this.props.document;
    }

    updateContactInfo(name: string, email: string): void {
        const trimmedName = name.trim();
        if (trimmedName.length === 0) {
            throw new ValidationError('Customer name cannot be empty');
        }
        this.props.name = trimmedName;
        this.props.email = email;
    }

    toJSON(): CustomerProps {
        return { ...this.props };
    }
}