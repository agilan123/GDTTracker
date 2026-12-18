import Ajv2020 from 'ajv/dist/2020'
import type { ValidateFunction } from 'ajv'
import type { Schema } from './fields'
import type { Json } from './values'

/** Checks setting values against their schema; errors are keyed by dotted path. */
const ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true })
ajv.addKeyword({ keyword: 'x-level', schemaType: 'string' })
ajv.addKeyword({ keyword: 'x-unit', schemaType: 'string' })
ajv.addKeyword({ keyword: 'x-hidden', schemaType: 'boolean' })

const cache = new WeakMap<Schema, ValidateFunction>()

export function compileSchema(schema: Schema): ValidateFunction {
  let v = cache.get(schema)
  if (!v) {
    v = ajv.compile(schema)
    cache.set(schema, v)
  }
  return v
}

export function validateValues(schema: Schema, values: Json): Record<string, string> {
  const validate = compileSchema(schema)
  if (validate(values)) return {}
  // Errors per path. "if/then/else" errors only say a branch failed; the
  // branch's own error, on the actual setting, already explains why.
  const byPath = new Map<string, ErrorObjectLike[]>()
  for (const e of validate.errors ?? []) {
    if (e.keyword === 'if' || e.keyword === 'then' || e.keyword === 'else') continue
    let path = e.instancePath.slice(1).replace(/\//g, '.')
    if (e.keyword === 'required') path = [path, e.params.missingProperty].filter(Boolean).join('.')
    byPath.set(path, [...(byPath.get(path) ?? []), e])
  }
  const out: Record<string, string> = {}
  for (const [path, errs] of byPath) {
    // A oneOf of consts reports one "const" error per option, then "oneOf":
    // the oneOf is the useful one. Otherwise the first error wins.
    const e = errs.find((x) => x.keyword === 'oneOf' || x.keyword === 'enum') ?? errs[0]
    out[path] = friendly(e.keyword, e.params as Record<string, unknown>, e.message)
  }
  return out
}

interface ErrorObjectLike {
  keyword: string
  params: Record<string, unknown>
  message?: string
}

function friendly(keyword: string, params: Record<string, unknown>, message?: string): string {
  switch (keyword) {
    case 'minimum':
      return `Must be at least ${params.limit}`
    case 'maximum':
      return `Must be at most ${params.limit}`
    case 'exclusiveMinimum':
      return `Must be more than ${params.limit}`
    case 'exclusiveMaximum':
      return `Must be less than ${params.limit}`
    case 'type':
      return params.type === 'integer' ? 'Must be a whole number' : `Must be a ${params.type}`
    case 'pattern':
      return 'Not in the expected format'
    case 'const':
      // A single allowed value, e.g. a rule that only allows RFS here.
      return `Must be ${String(params.allowedValue)} here`
    case 'enum':
    case 'oneOf':
      return 'Not one of the allowed values'
    default:
      return message ?? 'Invalid value'
  }
}
