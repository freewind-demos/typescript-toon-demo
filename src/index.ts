import { decode, encode } from '@toon-format/toon'

type JsonPrimitive = string | number | boolean | null
type JsonValue = JsonPrimitive | JsonObject | JsonValue[]
type JsonObject = { [key: string]: JsonValue }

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
  console.log('\nRound-trip 一致:', JSON.stringify(restored) === JSON.stringify(data))
}

printDemo('场景1: 单层列式对象', flatRows)
printDemo('场景2: 某字段为嵌套对象', nestedRows)
