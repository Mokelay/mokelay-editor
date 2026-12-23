import { timestampNanoseconds } from './generated/datetime-precision.js';
/** Preview implementations of bounded, pure server calculations. */
export function canonicalJson(value: unknown): string {
  let nodes = 0; const ancestors = new Set<object>();
  function visit(item: unknown, depth: number): unknown {
    if (++nodes > 100000 || depth > 64) throw new Error('JSON 超过资源预算。');
    if (item === null || typeof item === 'boolean' || typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item))) return item;
    if (!item || typeof item !== 'object' || ancestors.has(item)) throw new Error('需要 JSON 值。');
    if (!Array.isArray(item) && Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) throw new Error('需要 JSON 对象。');
    ancestors.add(item);
    let result: unknown;
    if (Array.isArray(item)) result = Array.from(item, child => visit(child, depth + 1));
    else {
      const record: Record<string, unknown> = Object.create(null);
      for (const key of Object.keys(item).sort()) {
        const descriptor = Object.getOwnPropertyDescriptor(item, key)!;
        if (!('value' in descriptor)) throw new Error('不允许访问器。');
        record[key] = visit(descriptor.value, depth + 1);
      }
      result = record;
    }
    ancestors.delete(item); return result;
  }
  const result = JSON.stringify(visit(value, 0));
  if (new TextEncoder().encode(result).length > 2 * 1024 * 1024) throw new Error('JSON 超过字节预算。');
  return result;
}
export function compareValues(value: unknown, input: unknown) {
  const p = input as { operator: string; type?: string; value: unknown };
  if (!p || !['eq','ne','gt','ge','lt','le'].includes(p.operator) || !['strict','integer','datetime'].includes(p.type ?? 'strict') || Object.keys(p).some(k => !['operator','type','value'].includes(k))) throw new Error('比较参数无效。');
  function normalize(v: unknown): string | number | boolean | bigint | null {
    if (p.type === 'integer') {
      if (typeof v === 'number' && Number.isSafeInteger(v)) return BigInt(v);
      if (typeof v === 'string' && v.length <= 128 && /^-?(?:0|[1-9][0-9]*)$/.test(v)) return BigInt(v);
    } else if (p.type === 'datetime') {
      return timestampNanoseconds(v);
    } else if (v === null || typeof v === 'boolean' || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) return v;
    throw new Error('比较值类型无效。');
  }
  const a = normalize(value), b = normalize(p.value);
  if (p.operator === 'eq') return a === b;
  if (p.operator === 'ne') return a !== b;
  if (a === null || b === null || typeof a === 'boolean' || typeof a !== typeof b) throw new Error('比较类型不一致。');
  return p.operator === 'gt' ? a > b : p.operator === 'ge' ? a >= b : p.operator === 'lt' ? a < b : a <= b;
}
export function normalizeUrlPath(value: unknown, input: unknown) {
  const p = input as { allowedPrefixes: string[]; fallback: string };
  const safe = (path: unknown): path is string => typeof path === 'string' && path.length <= 1024 && /^\/(?!\/)/.test(path) && !/[\\\x00-\x20\x7f%?#]/.test(path) && !path.split('/').some(part => part === '.' || part === '..');
  if (!p || !safe(p.fallback) || p.fallback.length > 256 || !Array.isArray(p.allowedPrefixes) || !p.allowedPrefixes.length || p.allowedPrefixes.length > 64 || p.allowedPrefixes.some(path => !safe(path) || path.length > 256)) throw new Error('路径白名单或默认路径无效。');
  if (typeof value !== 'string' || value.length > 1024) return p.fallback;
  try {
    const decoded = decodeURIComponent(value);
    return safe(decoded) && p.allowedPrefixes.some(prefix => decoded === prefix || (prefix !== '/' && decoded.startsWith(prefix.replace(/\/$/, '') + '/'))) ? decoded : p.fallback;
  } catch { return p.fallback; }
}

export function binaryCodec(value: unknown, options: unknown): unknown {
  const { from, to, maxBytes=1048576 } = options as { from: string; to: string; maxBytes?: number };
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16777216)throw new Error('binary_codec: 无效的字节预算');
  const encodings = ['utf8', 'base64', 'base64url', 'hex', 'bytes'];
  if (!encodings.includes(from) || !encodings.includes(to)) throw new Error('binary_codec: 需要 from/to 编码');
  let bytes: Uint8Array;
  const base64 = (b: Uint8Array) => { let text = ''; for (const byte of b) text += String.fromCharCode(byte); return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  if (from === 'bytes') { if (!(value instanceof Uint8Array)) throw new Error('binary_codec: 输入不是字节'); bytes = value; }
  else {
    if (typeof value !== 'string' || value.length > Math.max(4,2*maxBytes)) throw new Error('binary_codec: 输入无效');
    if (from === 'utf8') bytes = new TextEncoder().encode(value);
    else if (from === 'hex') { if (!/^(?:[a-fA-F0-9]{2})*$/.test(value)) throw new Error('binary_codec: Hex 无效'); bytes = Uint8Array.from(value.match(/../g) || [], hex => parseInt(hex, 16)); }
    else if (from==='base64') { const data=atob(value);if(btoa(data)!==value)throw new Error('binary_codec: Base64 不规范');bytes=Uint8Array.from(data,c=>c.charCodeAt(0)); }
    else { if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new Error('binary_codec: Base64URL 无效'); bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (base64(bytes) !== value) throw new Error('binary_codec: Base64URL 不规范'); }
  }
  if (bytes.byteLength > maxBytes) throw new Error('binary_codec: 超过字节预算');
  if (to === 'bytes') return bytes;
  if (to === 'utf8') return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (to === 'hex') return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  if(to==='base64'){let parts='';for(let i=0;i<bytes.length;i+=8192)parts+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(parts);}
  return base64(bytes);
}

export function normalizeContact(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('联系方式需要 kind/value');
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some(k => !['kind', 'value'].includes(k)) || !['phone','email'].includes(String(input.kind)) || typeof input.value !== 'string' || !input.value.length || input.value.length > 320) throw new Error('联系方式无效');
  const raw = input.value.trim();
  if (input.kind === 'phone') { const normalized = raw.replace(/[ ()-]/g, ''); if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) throw new Error('需要国际手机号'); return { kind: 'phone', issuer: 'phone:e164', value: normalized, masked: normalized.slice(0,3) + '****' + normalized.slice(-4) }; }
  const parts = raw.split('@');
  if (parts.length !== 2 || parts[0].length > 64 || /[\s/\\?#:%]/u.test(parts[1])) throw new Error('邮箱格式无效');
  const domain = new URL('https://' + parts[1]).hostname.toLowerCase(), normalized = parts[0] + '@' + domain;
  if ((normalized.length > 320 || !/^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i.test(normalized))) throw new Error('邮箱格式无效');
  return { kind: 'email', issuer: 'email:exact-local', value: normalized, masked: Array.from(parts[0])[0] + '***@' + (domain.length > 120 ? domain.slice(0,117) + '...' : domain) };
}
export { normalizeTime as normalizeDatetime } from './generated/normalizedTime';
