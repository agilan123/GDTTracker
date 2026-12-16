/**
 * The text of the R1 placeholder reply. R5 replaces it with the chat model.
 * `fileNames` are the files sent with the message; `changedSettings` counts
 * settings changed from their defaults (R3).
 */
export function placeholderReply(fileNames: string[], changedSettings: number, sample = false): string {
  const files = fileNames.length === 0 ? '' : fileNames.length === 1 ? `Got ${fileNames[0]}. ` : `Got ${fileNames.length} files. `
  const settings =
    changedSettings === 0 ? '' : changedSettings === 1 ? '1 setting changed from the defaults. ' : `${changedSettings} settings changed from the defaults. `
  const tail = sample
    ? "The engine isn't connected yet, so below is a sample result for NIST CTC 1 to show how callouts will look. It isn't from your file."
    : "The assistant isn't connected yet. Plugin results will appear here once the engine and chat are wired up."
  return files + settings + tail
}
