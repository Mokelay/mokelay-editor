import { readFile, writeFile } from 'node:fs/promises'
const root = new URL('../', import.meta.url)
// These pure contracts have no platform dependencies; Core owns their rules.
for (const [source, target] of [['create-contract.ts', 'createContract.ts'], ['aggregate-contract.ts', 'aggregateContract.ts'], ['object-read-contract.ts', 'objectReadContract.ts'], ['object-operation-contract.ts', 'objectOperationContract.ts'], ['update-contract.ts', 'updateContract.ts']]) {
  const input = new URL('../mokelay-server-core/src/utils/blocks/' + source, root)
  const text = '// Generated from mokelay-server-core/src/utils/blocks/' + source + '. Run npm run sync:runtime-blocks.\n' + await readFile(input, 'utf8')
  const output = new URL('src/api-builder/generated/' + target, root)
  if (process.argv.includes('--check')) {
    if (await readFile(output, 'utf8') !== text) throw new Error('Runtime block contract is stale: ' + target)
  } else await writeFile(output, text)
}
