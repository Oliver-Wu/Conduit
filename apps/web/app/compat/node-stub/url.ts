// 浏览器端 url 桩：Node 的 "url" 内置模块在浏览器不可用。
// sanitize-html 仅从 "url" 解构 fileURLToPath / pathToFileURL（且都有 if 守卫），
// 内联 HTML 清洗不会触发这些路径。这里提供浏览器安全的实现，使解构不抛错，
// 同时避免引入 npm `url` 包所依赖的 punycode/qs 等 Node 内置模块被再次外部化。
export function fileURLToPath(fileURL: string | URL): string {
  try {
    return new URL(fileURL.toString()).pathname;
  } catch {
    return "";
  }
}

export function pathToFileURL(filePath: string): URL {
  try {
    const normalized = filePath.startsWith("/") ? filePath : `/${filePath}`;
    return new URL(`file://${normalized}`);
  } catch {
    return new URL("file:///");
  }
}

export default { fileURLToPath, pathToFileURL };
