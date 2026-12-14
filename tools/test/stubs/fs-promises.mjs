export * from "node:fs/promises";
import { access } from "node:fs/promises";
export const exists = async path => access(path).then(() => true, () => false);
