import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const root=new URL('../',import.meta.url)
// These modules are pure TypeScript with no platform imports; committed output
// keeps standalone Editor builds possible while Core remains authoritative.
for(const[name,target]of [['content-blocks.ts','contentBlocks.ts'],['content-text.ts','contentText.ts'],['range-merge.ts','rangeMerge.ts'],['tree-inspection.ts','treeInspection.ts'],['collection-keys.ts','collection-keys.ts'],['collection-json.ts','collection-json.ts'],['collection-budget.ts','collectionBudget.ts'],['text-match.ts','textMatch.ts'],['array-join.ts','arrayJoin.ts'],['time-range.ts','timeRange.ts'],['time-availability.ts','timeAvailability.ts'],['recurrence-engine.ts','recurrenceEngine.ts'],['normalized-time.ts','normalizedTime.ts'],['integer-sum.ts','integerSum.ts'],['array-window.ts','arrayWindow.ts'],['csv-parser.ts','csvParser.ts'],['json-number.ts','jsonNumber.ts'],['graph-check.ts','graphCheck.ts'],['array-histogram.ts','arrayHistogram.ts'],['schedule-engine.ts','scheduleEngine.ts'],['domain-name.ts','domainName.ts'],['timezone-name.ts','timezoneName.ts'],['array-unique.ts','arrayUnique.ts'],['datetime-precision.ts','datetime-precision.ts'],['policy-evaluation.ts','policyEvaluate.ts'],['text-slice.ts','textSlice.ts'],['array-sort.ts','arraySort.ts'],['array-flatten.ts','arrayFlatten.ts'],['array-projection.ts','arrayProjection.ts'],['object-composition.ts','objectComposition.ts'],['url-query.ts','urlQuery.ts'],['datetime-diff.ts','datetimeDiff.ts']]){
 const source=new URL('../mokelay-server-core/src/utils/processors/'+name,root)
 const text='// Generated from mokelay-server-core/src/utils/processors/'+name+'. Run npm run sync:runtime-processors.\n'+(await readFile(source,'utf8')).replace("from './timezone-name.js'", "from './timezoneName.js'").replace("from './graph-check.js'","from './graphCheck.js'")
 const output=new URL('src/api-builder/generated/'+target,root)
 if(process.argv.includes('--check')){if(await readFile(output,'utf8')!==text)throw new Error('Runtime processor copy is stale: '+fileURLToPath(output))}
 else await writeFile(output,text)
}
