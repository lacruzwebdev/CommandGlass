/** Named, read-only operations. Validate again in the worker, independently of main. */
export const validContractLimit = (request: unknown) => request === undefined
    || typeof request === 'number' && Number.isSafeInteger(request) && request >= 0 && request <= 10000;
export const validContractId = (request: unknown) => typeof request === 'string' && request.length > 0 && request.length <= 512;
