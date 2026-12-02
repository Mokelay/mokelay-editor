import type { ActionInputDefinition } from 'mokelay-components/actions';

// Editor-only view of the source dictionary. It never becomes part of Action DSL.
export interface ActionValueSchema {
  type: string;
  required?: boolean;
  defaultValue?: unknown;
  options?: string[];
  properties?: Record<string, ActionValueSchema>;
  items?: ActionValueSchema;
  additionalProperties?: boolean | ActionValueSchema;
  supportsTemplate?: boolean;
  supportsProcessors?: boolean;
  templateOnly?: boolean;
}

const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
export const isTemplate = (value: unknown): value is { template: string; processors?: unknown } => record(value) && typeof value.template === 'string';

function splitType(type: string, separator: string): string[] {
  let depth = 0, start = 0;
  const parts: string[] = [];
  for (let i = 0; i < type.length; i++) {
    if ('<([{'.includes(type[i])) depth++;
    else if ('>)]}'.includes(type[i])) depth--;
    else if (type[i] === separator && depth === 0) { parts.push(type.slice(start, i).trim()); start = i + 1; }
  }
  return [...parts, type.slice(start).trim()];
}

export function schemaFromField(field: ActionInputDefinition): ActionValueSchema {
  const data = field.editor.data;
  const source = field as ActionInputDefinition & Pick<ActionValueSchema, 'properties' | 'items' | 'additionalProperties'>;
  return {
    type: field.type || 'unknown', required: field.required, defaultValue: field.defaultValue,
    supportsTemplate: field.supportsTemplate !== false, supportsProcessors: field.supportsProcessors !== false,
    options: Array.isArray(data.options) && data.options.every(option => typeof option === 'string') ? data.options as string[] : undefined,
    templateOnly: data.templateOnly === true,
    properties: source.properties ?? data.properties as ActionValueSchema['properties'],
    items: source.items ?? data.items as ActionValueSchema | undefined,
    additionalProperties: source.additionalProperties ?? data.additionalProperties as ActionValueSchema['additionalProperties']
  };
}

function arrayItemType(type: string) {
  if (type.endsWith('[]')) return type.slice(0, -2).replace(/^\((.*)\)$/, '$1');
  return /^(?:Array|ReadonlyArray)<(.*)>$/.exec(type)?.[1];
}

function recordItemType(type: string) {
  const body = /^Record<(.*)>$/.exec(type)?.[1];
  return body ? splitType(body, ',')[1] : undefined;
}

export function declaredProperty(schema: ActionValueSchema, key: string): ActionValueSchema | undefined {
  return schema.properties && Object.prototype.hasOwnProperty.call(schema.properties, key) ? schema.properties[key] : undefined;
}

export function childSchema(schema: ActionValueSchema, key?: string): ActionValueSchema {
  const inherited = { supportsTemplate: schema.supportsTemplate, supportsProcessors: schema.supportsProcessors };
  if (key !== undefined) {
    const additional = typeof schema.additionalProperties === 'object' ? schema.additionalProperties : undefined;
    const child: ActionValueSchema = declaredProperty(schema, key) ?? additional
      ?? { type: splitType(schema.type, '|').map(recordItemType).filter(Boolean).join('|') || 'unknown' };
    return { ...inherited, ...child };
  }
  return { ...inherited, ...(schema.items ?? { type: splitType(schema.type, '|').map(arrayItemType).filter(Boolean).join('|') || 'unknown' }) };
}

function typeKind(type: string): string | undefined {
  if (['string', 'number', 'boolean', 'null', 'object', 'array'].includes(type)) return type;
  if (arrayItemType(type)) return 'array';
  if (recordItemType(type) || type === 'MDatasourceApiObject' || type.startsWith('{')) return 'object';
  if (/^(['"]).*\1$/.test(type)) return 'string';
  return undefined;
}

// A union is still one declared contract. Existing values choose a compatible
// control; ambiguous empty values use JSON, never a type selector.
export function fixedKind(schema: ActionValueSchema, value?: unknown): string {
  if (schema.options?.length) return 'string';
  const types = splitType(schema.type, '|').filter(type => type !== 'undefined');
  const kinds = [...new Set(types.map(typeKind).filter(Boolean))];
  if (kinds.length === 1) return kinds[0]!;
  if (value !== undefined && !isTemplate(value)) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  }
  return 'json';
}

function matchesType(value: unknown, type: string): boolean {
  if (['unknown', 'any', ''].includes(type)) return true;
  if (type === 'undefined') return value === undefined;
  if (type === 'null') return value === null;
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'string' || type === 'boolean') return typeof value === type;
  if (typeKind(type) === 'array') return Array.isArray(value);
  if (typeKind(type) === 'object') return record(value);
  if (/^(['"]).*\1$/.test(type)) return value === type.slice(1, -1);
  if (type === 'true' || type === 'false') return value === (type === 'true');
  if (type === 'File') return typeof File !== 'undefined' && value instanceof File;
  if (type === 'Blob') return typeof Blob !== 'undefined' && value instanceof Blob;
  if (type === 'ArrayBuffer') return value instanceof ArrayBuffer;
  // Unrecognized named types need their dedicated Editor; don't invent a shape.
  return true;
}

export function valueTypeError(value: unknown, schema: ActionValueSchema, path = ''): string | undefined {
  if (value === undefined) return; // Incomplete drafts don't acquire defaults.
  if (isTemplate(value)) return schema.supportsTemplate === false ? `${path}: ${schema.type}` : undefined;
  if (schema.templateOnly || (schema.options?.length && !schema.options.includes(value as string))
    || !splitType(schema.type, '|').some(type => matchesType(value, type))) return `${path}: ${schema.type}`;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const error = valueTypeError(value[i], childSchema(schema), `${path}[${i}]`);
      if (error) return error;
    }
  } else if (record(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (schema.properties && !declaredProperty(schema, key) && schema.additionalProperties === false) return `${path}.${key}: undeclared`;
      const error = valueTypeError(child, childSchema(schema, key), path ? `${path}.${key}` : key);
      if (error) return error;
    }
  }
}

export function initialValue(schema: ActionValueSchema): unknown {
  if (schema.defaultValue !== undefined && !valueTypeError(schema.defaultValue, schema)) return JSON.parse(JSON.stringify(schema.defaultValue));
  if (schema.options?.length) return schema.options[0];
  const defaults: Record<string, unknown> = { string: '', number: 0, boolean: false, object: {}, array: [], null: null };
  return defaults[fixedKind(schema)];
}
