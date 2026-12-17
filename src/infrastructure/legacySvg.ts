/** Phase 1 file-format compatibility for containers without a registered reader. */
export function isLegacySvgContainer(elementName: string, dataKind: string): boolean {
  return elementName === 'g' && dataKind === 'box';
}
