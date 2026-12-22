/** Does a field ask for the paternal surname alone? `text` arrives clean: lowercase, no accents, no symbols. */
export function isPaternalSurname(text: string): boolean {
  return /\b(paterno|paternal|primer apellido)\b/.test(text) && !/\b(materno|maternal)\b/.test(text);
}
