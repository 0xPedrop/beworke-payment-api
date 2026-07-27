export type TransactionContext = unknown;

export interface UnitOfWork {
    run<T>(work: (ctx: TransactionContext) => Promise<T>): Promise<T>;
}