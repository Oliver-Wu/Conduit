// 浏览器端 fs 桩：Node 没有 fs，仅满足模块初始化时的引用
// postcss/previous-map 仅在解析带 sourcemap 的样式时才会真正调用
// existsSync/readFileSync；内联 HTML 清洗不会触发这些路径。
const noop = (): unknown => undefined;

export const existsSync = (_path?: string): boolean => false;
export const readFileSync = (_path?: string, _options?: unknown): string => "";
export const readdirSync = (_path?: string, _options?: unknown): string[] => [];
export const statSync = noop;
export const writeFileSync = noop;
export const mkdirSync = noop;

export default {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
  mkdirSync,
};
