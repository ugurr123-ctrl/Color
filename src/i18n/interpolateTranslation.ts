type TranslationParameters = Readonly<Record<string, string | number>>;

// Daily activity uses single braces; older dictionaries use double braces.
// Replace in a single pass so user-provided values cannot introduce another token.
export function interpolateTranslation(
  template: string,
  params?: TranslationParameters
): string {
  if (!params) return template;
  return template.replace(
    /\{\{\s*([\w.-]+)\s*\}\}|\{\s*([\w.-]+)\s*\}/g,
    (match, double: string | undefined, single: string | undefined) => {
      const key = double ?? single;
      return key !== undefined && Object.prototype.hasOwnProperty.call(params, key)
        ? String(params[key])
        : match;
    }
  );
}
