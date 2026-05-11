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

const flattenObject = (
  value: JsonObject,
  prefix = ''
): Record<string, JsonPrimitive> => {
  return Object.entries(value).reduce<Record<string, JsonPrimitive>>((acc, [key, child]) => {
    const nextPath = prefix ? `${prefix}.${key}` : key

    if (child === null || ['string', 'number', 'boolean'].includes(typeof child)) {
      acc[nextPath] = child
      return acc
    }

    if (Array.isArray(child)) {
      throw new Error(`暂不支持数组字段扁平化: ${nextPath}`)
    }

    Object.assign(acc, flattenObject(child, nextPath))
    return acc
  }, {})
}

const flattenNestedRows = (data: typeof nestedRows) => ({
  orders: data.orders.map((row) => flattenObject(row))
})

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
