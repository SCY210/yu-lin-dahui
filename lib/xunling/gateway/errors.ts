// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/errors.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
import { errorTable, type CommandError, type ErrorCode } from '../contracts/generated/spirit-garden';
import { wording } from './audits';

/** 传输层失败：会话、契约或版本问题，不产生收据。HTTP 适配层按 error.httpStatus 返回。 */
export class GatewayError extends Error {
  constructor(readonly error: CommandError) {
    super(error.message);
    this.name = 'GatewayError';
  }
}

/** 共用规则的提示仍写旧的货币名，wording 在出网关时统一换过来。 */
export function commandError(code: ErrorCode, message: string, extra: Partial<CommandError> = {}): CommandError {
  return { code, httpStatus: errorTable[code].httpStatus, message: wording(message), retryable: errorTable[code].retryable, ...extra };
}
