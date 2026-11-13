import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import prismaClient from '@prisma/client'

const { Prisma } = prismaClient
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'docs', 'database')
const DIAGRAM_DIR = join(OUT_DIR, 'diagrams')

const SCHEMAS = {
  identity: { title: 'Identity', about: 'Guests, staff, sessions, verification, route and account requests (G01–G04, G29, G47).' },
  audit: { title: 'Consent & Audit', about: 'Versioned consents, append-only consent trail, audit events, outbox and webhooks (G05, G47).' },
  care: { title: 'Care', about: 'Questionnaire, documents, providers, orders, appointments, results, reviews, programmes, plans, prescriptions (G06–G36).' },
  clinical_drafts: { title: 'Clinical Drafts', about: 'Unapproved and AI drafts. The guest DB role has no access (BR-04).' },
  voyage: { title: 'Voyage', about: 'Voyages, itinerary, bookings, preparation and the Personal Health Blueprint™ (G39–G43).' },
  ring: { title: 'Ring', about: 'Monitoring ring device, vendor connection, sync runs, daily metrics and baseline (G19–G21).' },
  billing: { title: 'Billing', about: 'Package / membership, payment methods, payments and itemised invoices (G11, G45).' },
  comms: { title: 'Comms', about: 'Secure messages, notifications, deliveries, preferences and push (G46).' },
}

const CARE_AREAS = {
  'care-assessment': {
    title: 'Care: assessment & documents',
    models: ['QuestionnaireTemplate', 'Questionnaire', 'QuestionnaireAmendment', 'Document', 'Provider'],
  },
  'care-orders': {
    title: 'Care: orders & appointments',
    models: ['Order', 'OrderStatusEvent', 'BloodTestDetails', 'ScanDetails', 'RingOrderDetails', 'Shipment', 'Appointment', 'AppointmentChange', 'PractitionerAvailability', 'PractitionerTimeOff'],
  },
  'care-results': {
    title: 'Care: results & clinical review',
    models: ['Report', 'StructuredValue', 'StructuredValueCorrection', 'Review', 'ReviewReport', 'Finding', 'Outcome', 'ExternalAppointment'],
  },
  'care-programmes': {
    title: 'Care: programmes, plans & medication',
    models: ['Programme', 'Consultation', 'Plan', 'PlanVersion', 'PlanTask', 'Prescription', 'PrescriptionItem', 'Formulation'],
  },
}

const { models, enums } = Prisma.dmmf.datamodel
const modelByName = new Map(models.map((m) => [m.name, m]))

const clean = (text = '', max = 60) => {
  const oneLine = text.replace(/\s+/g, ' ').replace(/"/g, "'").trim()
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine
}

function fkFieldNames(model) {
  return new Set(model.fields.filter((f) => f.kind === 'object').flatMap((f) => f.relationFromFields ?? []))
}

function isUniqueField(model, name) {
  const field = model.fields.find((f) => f.name === name)
  return Boolean(field?.isId || field?.isUnique)
}

function attributeLine(model, field, fks) {
  let type = field.type
  if (field.kind === 'enum') type = `enum_${type}`
  if (field.isList) type = `${type}[]`
  if (!field.isRequired) type = `${type}_opt`

  const keys = []
  const pk = field.isId || model.primaryKey?.fields?.includes(field.name)
  if (pk) keys.push('PK')
  if (fks.has(field.name)) keys.push('FK')
  if (field.isUnique && !pk) keys.push('UK')

  const note = field.documentation ? ` "${clean(field.documentation)}"` : ''
  return `    ${type} ${field.name}${keys.length ? ` ${keys.join(',')}` : ''}${note}`
}

function relationLines(includedModels) {
  const lines = []
  for (const model of includedModels) {
    for (const field of model.fields) {
      if (field.kind !== 'object' || !field.relationFromFields?.length) continue
      if (!includedModels.some((m) => m.name === field.type)) continue

      const fkName = field.relationFromFields[0]
      const oneToOne = field.relationFromFields.length === 1 && isUniqueField(model, fkName)
      const parent = field.isRequired ? '||' : '|o'
      const child = oneToOne ? 'o|' : 'o{'
      lines.push(`  ${field.type} ${parent}--${child} ${model.name} : "${field.name}"`)
    }
  }
  return [...new Set(lines)]
}

function erDiagram(modelNames, { keysOnly = false } = {}) {
  const core = modelNames.map((n) => modelByName.get(n))
  const coreNames = new Set(modelNames)
  const stubs = new Set()

  for (const model of core) {
    for (const field of model.fields) {
      if (field.kind === 'object' && field.relationFromFields?.length && !coreNames.has(field.type)) stubs.add(field.type)
    }
  }

  const blocks = []
  for (const model of core) {
    const fks = fkFieldNames(model)
    const attrs = model.fields
      .filter((f) => f.kind !== 'object')
      .filter((f) => !keysOnly || f.isId || fks.has(f.name) || model.primaryKey?.fields?.includes(f.name))
      .map((f) => attributeLine(model, f, fks))
    blocks.push(`  ${model.name} {\n${attrs.join('\n')}\n  }`)
  }
  for (const name of stubs) {
    const stub = modelByName.get(name)
    blocks.push(`  ${name} {\n    String id PK "→ ${stub.schema}.${name}"\n  }`)
  }

  const included = [...core, ...[...stubs].map((n) => modelByName.get(n))]
  return ['erDiagram', ...blocks, ...relationLines(included)].join('\n')
}

function overviewDiagram() {
  const lines = ['flowchart LR']
  const style = {
    identity: 'fill:#1E4A48,stroke:#1E4A48,color:#FAF7F2',
    clinical_drafts: 'fill:#F6E2DE,stroke:#A5463C,color:#A5463C,stroke-dasharray: 5 4',
  }

  for (const [schema, meta] of Object.entries(SCHEMAS)) {
    const names = models.filter((m) => m.schema === schema).map((m) => m.name)
    const rows = []
    for (let i = 0; i < names.length; i += 3) rows.push(names.slice(i, i + 3).join(', '))
    lines.push(`  ${schema}["\`**${meta.title}**\n_${schema}_ · ${names.length} tables\n${rows.join('\n')}\`"]`)
    lines.push(`  style ${schema} ${style[schema] ?? 'fill:#FFFFFF,stroke:#B89B6E,color:#2E2B28'}`)
  }

  const counts = new Map()
  for (const model of models) {
    for (const field of model.fields) {
      if (field.kind !== 'object' || !field.relationFromFields?.length) continue
      const target = modelByName.get(field.type)
      if (target.schema === model.schema) continue
      const key = `${model.schema}->${target.schema}`
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  for (const [key, count] of [...counts].sort()) {
    const [from, to] = key.split('->')
    lines.push(`  ${from} -->|${count} FK| ${to}`)
  }
  lines.push('  clinical_drafts -.-|"no FK, no guest access (BR-04)"| identity')
  return lines.join('\n')
}

function enumTables() {
  const bySchema = new Map()
  for (const e of enums) {
    const schema = findEnumSchema(e.name)
    if (!bySchema.has(schema)) bySchema.set(schema, [])
    bySchema.get(schema).push(e)
  }
  const out = []
  for (const schema of Object.keys(SCHEMAS)) {
    const list = bySchema.get(schema)
    if (!list?.length) continue
    out.push(`### ${SCHEMAS[schema].title} enums`, '', '| Enum | Values | Notes |', '|---|---|---|')
    for (const e of list) {
      out.push(`| \`${e.name}\` | ${e.values.map((v) => `\`${v.name}\``).join(' · ')} | ${clean(e.documentation ?? '', 120)} |`)
    }
    out.push('')
  }
  return out.join('\n')
}

function findEnumSchema(enumName) {
  if (enumName === 'ActorType') return 'audit'
  const user = models.find((m) => m.fields.some((f) => f.kind === 'enum' && f.type === enumName))
  return user?.schema ?? 'audit'
}

const diagrams = { overview: { title: 'Domain overview', source: overviewDiagram() } }
for (const [schema, meta] of Object.entries(SCHEMAS)) {
  if (schema === 'care') continue
  const names = models.filter((m) => m.schema === schema).map((m) => m.name)
  diagrams[schema] = { title: meta.title, about: meta.about, source: erDiagram(names) }
}
for (const [key, area] of Object.entries(CARE_AREAS)) {
  diagrams[key] = { title: area.title, about: SCHEMAS.care.about, source: erDiagram(area.models) }
}
diagrams['full-keys'] = {
  title: 'Full schema (keys only)',
  about: 'Every table with primary and foreign keys only, to see the whole shape at once.',
  source: erDiagram(models.map((m) => m.name), { keysOnly: true }),
}

const placed = new Set(Object.values(CARE_AREAS).flatMap((a) => a.models))
const missing = models.filter((m) => m.schema === 'care' && !placed.has(m.name)).map((m) => m.name)
if (missing.length) throw new Error(`Add these care models to CARE_AREAS: ${missing.join(', ')}`)

rmSync(DIAGRAM_DIR, { recursive: true, force: true })
mkdirSync(DIAGRAM_DIR, { recursive: true })
for (const [key, diagram] of Object.entries(diagrams)) {
  writeFileSync(join(DIAGRAM_DIR, `${key}.mmd`), `${diagram.source}\n`)
}

const fkCount = models.reduce((n, m) => n + m.fields.filter((f) => f.kind === 'object' && f.relationFromFields?.length).length, 0)
const md = [
  '<!-- GENERATED by scripts/generate-erd.mjs from prisma/schema. Do not edit by hand. -->',
  '# HELIXA: Entity-Relationship Diagrams',
  '',
  `**${models.length} tables · ${enums.length} enums · ${fkCount} foreign keys · ${Object.keys(SCHEMAS).length} Postgres schemas**`,
  '',
  'Legend: `PK` primary key · `FK` foreign key · `UK` unique · `_opt` nullable · `[]` array · `enum_X` enum type.',
  'Crow\'s foot: `||` exactly one · `|o` zero or one · `o{` zero or many. Grey stub boxes are tables from another area.',
  '',
  ...Object.entries(diagrams).flatMap(([key, d]) => [
    `## ${d.title}`,
    '',
    d.about ? `${d.about}\n` : '',
    `![${d.title}](diagrams/${key}.svg)`,
    '',
    '<details><summary>Mermaid source</summary>',
    '',
    '```mermaid',
    d.source,
    '```',
    '',
    '</details>',
    '',
  ]),
  '## Enums and state machines',
  '',
  enumTables(),
].join('\n')

writeFileSync(join(OUT_DIR, 'ERD.md'), md)
console.log(`ERD written: ${Object.keys(diagrams).length} diagrams, ${models.length} tables → docs/database/`)
