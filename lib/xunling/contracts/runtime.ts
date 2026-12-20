// 由灵宠仓库 tools/live-store/export.mjs 从 contracts/runtime.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 生成的 TS 契约共用的校验与规范化。描述表由 contracts/generate.mjs 写入 generated/，这里不含任何字段定义。

export type Descriptor =
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'external' }
  | { kind: 'object'; fields: readonly (readonly [name: string, type: string, optional: boolean])[] }
  | { kind: 'union'; tag: string; variants: Readonly<Record<string, string>> };

export type CheckMode = 'strict' | 'tolerant';

export class ContractError extends Error {
  constructor(readonly path: string, message: string) {
    super(`${path}：${message}`);
    this.name = 'ContractError';
  }
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const int32 = (v: number) => Number.isSafeInteger(v) && v >= -2147483648 && v <= 2147483647;

function primitive(type: string, value: unknown, path: string) {
  switch (type) {
    case 'string':
      if (typeof value !== 'string') throw new ContractError(path, '应为字符串');
      return value;
    case 'uuid':
      if (typeof value !== 'string' || !uuid.test(value)) throw new ContractError(path, '应为 UUID');
      return value;
    case 'bool':
      if (typeof value !== 'boolean') throw new ContractError(path, '应为布尔值');
      return value;
    case 'int':
      if (typeof value !== 'number' || !int32(value)) throw new ContractError(path, '应为 32 位整数');
      return value;
    case 'ms':
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new ContractError(path, '应为 UTC 毫秒');
      return value;
    case 'half':
      if (typeof value !== 'number' || !Number.isSafeInteger(value * 2)) throw new ContractError(path, '应为整数或半数');
      return value;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new ContractError(path, '应为有限数');
      return value;
  }
  return undefined;
}

const isPrimitive = (type: string) => ['string', 'uuid', 'bool', 'int', 'ms', 'half', 'number'].includes(type);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** 深拷贝纯 JSON 值，拒绝 undefined、函数、非有限数等不能往返的内容。 */
function jsonCopy(value: unknown, path: string): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new ContractError(path, '外部事件含非有限数');
    return value;
  }
  if (Array.isArray(value)) return value.map((v, i) => jsonCopy(v, `${path}[${i}]`));
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = jsonCopy(v, `${path}.${k}`);
    return out;
  }
  throw new ContractError(path, '外部事件含非 JSON 值');
}

export function checkWith(table: Record<string, Descriptor>, type: string, value: unknown, mode: CheckMode, path = type): unknown {
  if (type.endsWith('[]')) {
    if (!Array.isArray(value)) throw new ContractError(path, '应为数组');
    const item = type.slice(0, -2);
    return value.map((v, i) => checkWith(table, item, v, mode, `${path}[${i}]`));
  }
  if (isPrimitive(type)) return primitive(type, value, path);
  const d = table[type];
  if (!d) throw new ContractError(path, `未知类型 ${type}`);
  switch (d.kind) {
    case 'enum':
      if (typeof value !== 'string') throw new ContractError(path, '应为字符串');
      if (mode === 'strict' && !d.values.includes(value)) throw new ContractError(path, `未知取值 ${value}`);
      return value;
    case 'external':
      if (!isRecord(value)) throw new ContractError(path, '应为对象');
      return jsonCopy(value, path);
    case 'object': {
      if (!isRecord(value)) throw new ContractError(path, '应为对象');
      const out: Record<string, unknown> = {};
      for (const [name, fieldType, optional] of d.fields) {
        const v = value[name];
        if (v === undefined) {
          if (!optional) throw new ContractError(`${path}.${name}`, '缺少必填字段');
          continue;
        }
        out[name] = checkWith(table, fieldType, v, mode, `${path}.${name}`);
      }
      if (mode === 'strict') {
        for (const key of Object.keys(value)) {
          if (value[key] !== undefined && !d.fields.some(([name]) => name === key)) throw new ContractError(`${path}.${key}`, '不在白名单内');
        }
      }
      return out;
    }
    case 'union': {
      if (!isRecord(value)) throw new ContractError(path, '应为对象');
      const tag = value[d.tag];
      if (typeof tag !== 'string') throw new ContractError(`${path}.${d.tag}`, '缺少分支标签');
      const variant = Object.hasOwn(d.variants, tag) ? d.variants[tag] : undefined;
      if (!variant) {
        if (mode === 'strict') throw new ContractError(`${path}.${d.tag}`, `未知分支 ${tag}`);
        return jsonCopy(value, path);
      }
      const { [d.tag]: _tag, ...rest } = value;
      return { [d.tag]: tag, ...(checkWith(table, variant, rest, mode, path) as object) };
    }
  }
}

export function encodeWith(table: Record<string, Descriptor>, type: string, value: unknown, path = type): unknown {
  if (type.endsWith('[]')) {
    if (!Array.isArray(value)) throw new ContractError(path, '应为数组');
    const item = type.slice(0, -2);
    return value.map((v, i) => encodeWith(table, item, v, `${path}[${i}]`));
  }
  if (isPrimitive(type)) return primitive(type, value, path);
  const d = table[type];
  if (!d) throw new ContractError(path, `未知类型 ${type}`);
  switch (d.kind) {
    case 'enum':
      if (typeof value !== 'string' || !d.values.includes(value)) throw new ContractError(path, `未知取值 ${String(value)}`);
      return value;
    case 'external':
      return jsonCopy(value, path);
    case 'object': {
      if (!isRecord(value)) throw new ContractError(path, '应为对象');
      const out: Record<string, unknown> = {};
      for (const [name, fieldType, optional] of d.fields) {
        const v = value[name];
        if (v === undefined) {
          if (!optional) throw new ContractError(`${path}.${name}`, '缺少必填字段');
          continue;
        }
        out[name] = encodeWith(table, fieldType, v, `${path}.${name}`);
      }
      return out;
    }
    case 'union': {
      if (!isRecord(value)) throw new ContractError(path, '应为对象');
      const tag = value[d.tag];
      const variant = typeof tag === 'string' && Object.hasOwn(d.variants, tag) ? d.variants[tag] : undefined;
      if (!variant) throw new ContractError(`${path}.${d.tag}`, `未知分支 ${String(tag)}`);
      return { [d.tag]: tag, ...(encodeWith(table, variant, value, path) as object) };
    }
  }
}
