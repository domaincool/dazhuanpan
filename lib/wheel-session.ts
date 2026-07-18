export function removeSelectedOption(options: string[], selected: string): string[] {
  return options.filter((option) => option !== selected);
}

export function getTerminalOption(options: string[]): string | null {
  return options.length === 1 ? options[0] : null;
}
