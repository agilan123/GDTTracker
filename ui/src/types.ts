/** A plugin as the host sees it. R2 replaces the stub list with manifests
 *  loaded from ui/plugins/*.json (contracts/plugin.schema.json). */
export interface PluginInfo {
  id: string
  name: string
  description: string
  /** File extensions this plugin accepts, lower case, with the dot. */
  accepts: string[]
  /** Optional text a valid file must start with (after whitespace), e.g. a
   *  format header. Lets the host reject renamed files before upload. */
  signature?: string
  /** Optional per-plugin size cap in bytes; the host default applies otherwise. */
  maxBytes?: number
  /** Example prompts shown on the first screen while the plugin is enabled. */
  suggestions?: string[]
}

export interface Attachment {
  id: string
  file: File
  name: string
  size: number
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  text: string
  attachments: Attachment[]
  createdAt: number
}
