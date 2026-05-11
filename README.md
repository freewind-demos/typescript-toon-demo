# typescript-toon-demo

最小 `TypeScript + Node` demo。

目标：

- 演示 `TOON` 如何编码单层对象数组
- 演示 nested object 直接 encode 时的输出形态
- 演示先扁平化再 encode，减少重复 field
- 对比几种格式的 `chars` 与 `o200k_base tokens`

## 安装

```bash
pnpm install
```

## 运行

```bash
pnpm demo
```

## 代码位置

- 入口：[src/index.ts](/Volumes/SN550-2T/freewind-demos/typescript-toon-demo/src/index.ts)

## 演示内容

### 1. 单层 rows

输入是这种 uniform rows：

```ts
const flatRows = {
  employees: [
    { id: 1, name: 'Ada', dept: 'R&D', active: true },
    { id: 2, name: 'Linus', dept: 'Platform', active: false }
  ]
}
```

`TOON` 会压成列表头 + 行数据：

```toon
employees[2]{id,name,dept,active}:
  1,Ada,R&D,true
  2,Linus,Platform,false
```

特点：

- field 名只出现 1 次
- 很适合 uniform primitive rows

### 2. nested object 直接 encode

输入里若某个 field 是 object：

```ts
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
    }
  ]
}
```

直接 `encode` 后，`TOON` 会退回缩进结构：

```toon
orders[2]:
  - id: SO-1001
    amount: 128.5
    customer:
      id: C-01
      name: Ada
      contact:
        city: Shanghai
        email: ada@example.com
```

特点：

- 可读
- lossless
- 但 field 会重复，不够省 token

### 3. nested rows 先扁平化再 encode

把 nested field 改成 dotted path：

```ts
{
  id: 'SO-1001',
  amount: 128.5,
  'customer.id': 'C-01',
  'customer.name': 'Ada',
  'customer.contact.city': 'Shanghai',
  'customer.contact.email': 'ada@example.com'
}
```

再 `encode`：

```toon
orders[2]{id,amount,customer.id,customer.name,customer.contact.city,customer.contact.email}:
  SO-1001,128.5,C-01,Ada,Shanghai,ada@example.com
  SO-1002,256,C-02,Linus,Hangzhou,linus@example.com
```

特点：

- field 名只声明 1 次
- 比 nested 直接 encode 更省 token

## 格式对比

当前 demo 用 `o200k_base` 做 token 统计。

`orders` 这组数据的结果：

| format | chars | tokens |
| --- | ---: | ---: |
| TOON nested 直接 encode | 308 | 未单独统计 |
| TOON 扁平 + comma | 194 | 65 |
| TOON 扁平 + tab | 195 | 61 |
| TSV 仅表头+数据 | 178 | 53 |
| JSON compact 仅 rows | 309 | 82 |

## 结论

- 纯表格、uniform rows → `TSV/CSV` 往往最省
- 想保留 `TOON` 结构感 → `扁平化 + tab delimiter` 更优
- deeply nested / non-uniform data → `TOON` 不一定最省
- nested rows 若要省 token，核心不是“直接 encode”，而是“先扁平化”

## 备注

- demo 里 `flattenObject` 目前只处理 object nesting
- 若 field 里再出现 array，会直接抛错
- 这个 demo 目标是展示 token 成本，不是做通用 serializer
