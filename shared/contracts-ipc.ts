/** Named, read-only operations. Validate again in the worker, independently of main. */
export function validContractsRequest(operation: string, request: unknown): boolean {
  if (operation === 'contracts') return request === undefined
    || typeof request === 'number' && Number.isSafeInteger(request) && request >= 0 && request <= 10000;
  if (operation === 'contract') return typeof request === 'string' && request.length > 0 && request.length <= 512;
  return operation === 'blueprints' && request === undefined;
}
