/** A plugin endpoint, as declared in contracts/plugin.schema.json. */
export interface Endpoint {
  method: 'GET' | 'POST'
  url: string
  body?: 'none' | 'json' | 'multipart'
  fields?: string[]
}

/** Tool definition handed to the chat model (R5). */
export interface PluginTool {
  name: string
  description: string
  input_schema: { type: 'object'; [key: string]: unknown }
}

/** A plugin manifest from ui/plugins/*.json. Mirrors contracts/plugin.schema.json
 *  (owner: Rahul); the loader validates every manifest against that schema. */
export interface PluginManifest {
  $comment?: string
  schema: 'plugin/0.1'
  id: string
  name: string
  description: string
  /** File extensions this plugin accepts, lower case, with the dot. */
  accepts: string[]
  /** Text a valid file starts with, e.g. a format header. */
  signature?: string
  /** Per-plugin size cap in bytes; the host default applies otherwise. */
  maxBytes?: number
  /** Example prompts shown on the first screen while the plugin is enabled. */
  suggestions?: string[]
  /** Repo-relative path of the schema the settings form is built from (R3). */
  settings_schema?: string
  profiles_endpoint?: Endpoint
  run: Endpoint
  renderers?: string[]
  tool?: PluginTool
}

/** A manifest that failed to load, shown in the sidebar. */
export interface ManifestError {
  /** File name, e.g. "broken.json". */
  source: string
  message: string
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
  /** A plugin result drawn under the text by the plugin's renderer (R4). */
  result?: PluginResult
}

export interface PluginResult {
  pluginId: string
  data: unknown
  /** True for the labelled sample shown before the engine is connected. */
  sample?: boolean
}
