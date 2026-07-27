import { Customer } from '@domain/entities/customer';
import { TransactionContext } from './unit-of-work';

export interface CustomerRepository {
    create(customer: Customer, ctx?: TransactionContext): Promise<void>;
    findByDocument(document: string, ctx?: TransactionContext): Promise<Customer | null>;
}
