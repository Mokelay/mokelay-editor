export interface ClientBlockMethodParameter {
  name: string;
  label: string;
  labelEn?: string;
  description: string;
  descriptionEn?: string;
  type: string;
  optional: boolean;
  editor: { type: string; data: Record<string, unknown> };
  defaultValue?: unknown;
  properties?: Record<string, unknown>;
  items?: Record<string, unknown>;
  additionalProperties?: unknown;
}
export interface ClientBlockMethodDefinition {
  name: string;
  label: string;
  labelEn?: string;
  description: string;
  descriptionEn?: string;
  params: ClientBlockMethodParameter[] | null;
  returns: string;
  async: boolean;
  exposed: boolean;
  actionCallable: boolean;
}
export const methodEditorNames: string[];
export function normalizeClientBlockMethods(value: unknown): ClientBlockMethodDefinition[];
export function validateClientBlockMethods(value: unknown, blockType: string, editorNames?: Iterable<string>): void;
