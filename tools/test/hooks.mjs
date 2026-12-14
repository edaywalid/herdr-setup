// Resolve hook for register.mjs: bare runtime module names go to stubs/.
const STUBS = { herdr: "herdr.mjs", "herdr-test": "herdr-test.mjs", "gpui-kit": "gpui-kit.mjs", "gpui-base": "gpui-base.mjs" };

export async function resolve(specifier, context, next) {
  if (STUBS[specifier]) return { url: new URL(`./stubs/${STUBS[specifier]}`, import.meta.url).href, shortCircuit: true };
  // The app's fs/promises has `exists`; Node's doesn't. Only mod code gets the stand-in.
  if (specifier === "fs/promises" && context.parentURL && !context.parentURL.includes("/tools/test/"))
    return { url: new URL("./stubs/fs-promises.mjs", import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
