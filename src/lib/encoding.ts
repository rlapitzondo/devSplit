export const encodings = ['utf8', 'utf8-bom', 'utf16-le', 'utf16-be', 'windows-1252', 'latin1'] as const;
export type TextEncoding = typeof encodings[number];
export const encodingNames: Record<TextEncoding, string> = {
  utf8: 'UTF-8', 'utf8-bom': 'UTF-8 BOM', 'utf16-le': 'UTF-16 LE', 'utf16-be': 'UTF-16 BE',
  'windows-1252': 'Windows-1252', latin1: 'ISO-8859-1',
};
