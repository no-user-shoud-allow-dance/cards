/**
 * Re-export shim: the diacritic replacement dictionaries moved into core
 * (`#lib/core/learning/compare.ts`) so the typing mode's normalization can
 * use them — core may not import components. The signature is unchanged;
 * pure mode keeps working through this path.
 */
export { applyReplacements } from "#lib/core/learning/compare";
