import { decode, encode } from '@toon-format/toon'
import { getEncoding } from 'js-tiktoken'

type JsonPrimitive = string | number | boolean | null
type JsonValue = JsonPrimitive | JsonObject | JsonValue[]
type JsonObject = { [key: string]: JsonValue }
type FlatRow = Record<string, JsonPrimitive>

const tokenEncoder = getEncoding('o200k_base')

const isJsonPrimitive = (value: JsonValue): value is JsonPrimitive =>
  value === null || ['string', 'number', 'boolean'].includes(typeof value)

const flatRows = {
  employees: [
    { id: 1, name: 'Ada', dept: 'R&D', active: true },
    { id: 2, name: 'Linus', dept: 'Platform', active: false }
  ]
} satisfies JsonObject

const nestedRows = {
  orders: [
    {
      id: 'SO-1001',
      amount: 128.5,
      customer: {
        id: 'C-01',
        name: 'Ada',
        contact: {
          city: 'Shanghai',
          email: 'ada@example.com'
        }
      }
    },
    {
      id: 'SO-1002',
      amount: 256,
      customer: {
        id: 'C-02',
        name: 'Linus',
        contact: {
          city: 'Hangzhou',
          email: 'linus@example.com'
        }
      }
    }
  ]
} satisfies JsonObject

const flattenObject = (
  value: JsonObject,
  prefix = ''
): Record<string, JsonPrimitive> => {
  return Object.entries(value).reduce<Record<string, JsonPrimitive>>((acc, [key, child]) => {
    const nextPath = prefix ? `${prefix}.${key}` : key

    if (isJsonPrimitive(child)) {
      acc[nextPath] = child
      return acc
    }

    if (Array.isArray(child)) {
      throw new Error(`暂不支持数组字段扁平化: ${nextPath}`)
    }

    Object.assign(acc, flattenObject(child as JsonObject, nextPath))
    return acc
  }, {})
}

const flattenNestedRows = (data: typeof nestedRows) => ({
  orders: data.orders.map((row) => flattenObject(row))
})

const countTokens = (text: string) => tokenEncoder.encode(text).length

const primitiveToCell = (value: JsonPrimitive) => {
  if (value === null) return 'null'
  return String(value)
}

const toTsv = (rows: FlatRow[]) => {
  const fields = Object.keys(rows[0] ?? {})
  const header = fields.join('\t')
  const lines = rows.map((row) => fields.map((field) => primitiveToCell(row[field])).join('\t'))
  return [header, ...lines].join('\n')
}

const printVariant = (title: string, text: string) => {
  console.log(`\n--- ${title} ---`)
  console.log(text)
  console.log(`chars=${text.length}, tokens=${countTokens(text)}`)
}

const collectFieldPaths = (value: JsonValue, prefix = ''): string[] => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : []
  }

  return Object.entries(value).flatMap(([key, child]) => {
    const nextPath = prefix ? `${prefix}.${key}` : key

    if (Array.isArray(child)) {
      if (child.every(isPrimitiveObject)) {
        return [`${nextPath}{${Object.keys(child[0] ?? {}).join(',')}}`]
      }

      return [nextPath, ...child.flatMap((item) => collectFieldPaths(item, `${nextPath}[]`))]
    }

    if (child !== null && typeof child === 'object') {
      return [nextPath, ...collectFieldPaths(child, nextPath)]
    }

    return [nextPath]
  })
}

const isPrimitiveObject = (value: JsonValue): value is JsonObject => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  return Object.values(value).every(
    (item) => item === null || ['string', 'number', 'boolean'].includes(typeof item)
  )
}

const printDemo = (title: string, data: JsonObject) => {
  const toon = encode(data)
  const restored = decode(toon)
  const fieldPaths = [...new Set(collectFieldPaths(data))]

  console.log(`\n=== ${title} ===`)
  console.log('字段路径:')
  for (const path of fieldPaths) {
    console.log(`- ${path}`)
  }
  console.log('\nTOON 输出:')
  console.log(toon)
  console.log('\nTOON 长度:', toon.length)
  console.log('\nRound-trip 一致:', JSON.stringify(restored) === JSON.stringify(data))
}

printDemo('场景1: 单层列式对象', flatRows)
printDemo('场景2A: 嵌套对象，直接 encode', nestedRows)
printDemo('场景2B: 嵌套对象，扁平化后 encode', flattenNestedRows(nestedRows))

const flatOrders = flattenNestedRows(nestedRows).orders
const toonFlatComma = encode({ orders: flatOrders })
const toonFlatTab = encode({ orders: flatOrders }, { delimiter: '\t' })
const tsv = toTsv(flatOrders)
const compactJson = JSON.stringify(flatOrders)

console.log('\n=== 场景2C: 更省 token 的写法对比 ===')
printVariant('TOON 扁平 + comma', toonFlatComma)
printVariant('TOON 扁平 + tab', toonFlatTab)
printVariant('TSV 仅表头+数据', tsv)
printVariant('JSON compact 仅 rows', compactJson)
