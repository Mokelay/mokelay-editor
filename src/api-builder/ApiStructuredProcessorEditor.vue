<script setup lang="ts">
import { computed } from 'vue';
import ApiArrayProjectionEditor from './ApiArrayProjectionEditor.vue';
import ApiTreeRuleEditor from './ApiTreeRuleEditor.vue';
import ApiCsvParserEditor from './ApiCsvParserEditor.vue';
import ApiJsonSchemaEditor from './ApiJsonSchemaEditor.vue';
const props = defineProps<{ name: string; modelValue: unknown }>();
const emit = defineEmits<{ (event: 'update:modelValue', value: unknown): void }>();
const options = computed(() => props.modelValue && typeof props.modelValue === 'object' && !Array.isArray(props.modelValue) ? props.modelValue as Record<string, unknown> : (props.name === 'datetime_normalize' && typeof props.modelValue === 'number' ? { offsetSeconds: props.modelValue } : {}));
function update(key: string, value: unknown) { emit('update:modelValue', { ...options.value, [key]: value }); }
function parse(value: string) { try { return JSON.parse(value); } catch { return value; } }
function format(value: unknown) { return typeof value === 'string' ? value : JSON.stringify(value ?? null); }
const reducers = computed<Record<string, unknown>>(() => options.value.reducers && typeof options.value.reducers === 'object' && !Array.isArray(options.value.reducers) ? options.value.reducers as Record<string,unknown> : {});
function reducerKind(value: unknown) { return typeof value === 'string' ? value : 'rank'; }
function reducerDirection(value: unknown) { return (value as {direction?:string})?.direction ?? 'max'; }
function reducerOrder(value: unknown) { const v = value as { order?: string[] }; return Array.isArray(v?.order) ? v.order.join(', ') : ''; }
function setReducer(key: string, value: unknown) { update('reducers', { ...reducers.value, [key]: value }); }
function removeReducer(key: string) { const next = { ...reducers.value }; delete next[key]; update('reducers',next); }
function renameReducer(key: string, name: string) { if (!name.trim() || (key !== name && Object.prototype.hasOwnProperty.call(reducers.value,name))) return; const next={...reducers.value}; const v=next[key]; delete next[key]; next[name]=v; update('reducers',next); }
function addReducer() { let n=1; while(Object.prototype.hasOwnProperty.call(reducers.value,'field'+n))n++; setReducer('field'+n,'min'); }
const sortKeys = computed<Array<Record<string,unknown>>>(() => Array.isArray(options.value.keys) ? options.value.keys : []);
function sortKey(index:number,key:string,value:unknown){update('keys',sortKeys.value.map((row,i)=>i===index?{...row,[key]:value}:row))}
function recurrenceOptional(key:string,value:string){const next={...options.value};if(!value.trim())delete next[key];else next[key]=parse(value);emit('update:modelValue',next)}
const rangePrefix=computed(()=>options.value.prefix&&typeof options.value.prefix==='object'?options.value.prefix as Record<string,unknown>:{});
function joinItemBudget(value:string){const next={...options.value};if(value==='')delete next.maxItemCodepoints;else next.maxItemCodepoints=Number(value);emit('update:modelValue',next)}
function rangeBudget(value:string){const next={...options.value};if(value==='')delete next.maxRanges;else next.maxRanges=Number(value);emit('update:modelValue',next)}
function rangePrefixEnabled(enabled:boolean){const next={...options.value};if(enabled)next.prefix={start:'1',through:'0'};else delete next.prefix;emit('update:modelValue',next)}
function rangeEndpoint(name:string,value:string){update('prefix',{...rangePrefix.value,[name]:value.trim().startsWith('{')?parse(value):value})}
function uniqueKeys(value:string){const next={...options.value};if(value.trim()==='')delete next.keyPointers;else next.keyPointers=value.split('\n');emit('update:modelValue',Object.keys(next).length?next:[])}
function datetimeFloor(value:string){const next={...options.value};if(value)next.floorSeconds=Number(value);else delete next.floorSeconds;emit('update:modelValue',next)}
function datetimeShiftMode(mode:string){const next={...options.value};delete next.offsetSeconds;delete next.subtractDays;delete next.subtractMinutes;next[mode==='days'?'subtractDays':mode==='minutes'?'subtractMinutes':'offsetSeconds']=0;emit('update:modelValue',next)}
function datetimeMode(mode:string){const shift=Object.prototype.hasOwnProperty.call(options.value,'subtractMinutes')?{subtractMinutes:options.value.subtractMinutes}:Object.prototype.hasOwnProperty.call(options.value,'subtractDays')?{subtractDays:options.value.subtractDays}:{offsetSeconds:options.value.offsetSeconds??0};emit('update:modelValue',mode!=='utc'?{...shift,format:mode,timeZone:'UTC'}:shift)}
const filterArgs=computed(()=>Array.isArray(props.modelValue)?props.modelValue:[props.modelValue]);
const filterBudget=computed(()=>filterArgs.value[1] as {maxItems?:unknown}|undefined);
function filterSchema(schema:unknown){emit('update:modelValue',filterArgs.value.length===2?[schema,filterArgs.value[1]]:schema)}
function collectionBudget(value:string){
 if(props.name==='array_filter'){emit('update:modelValue',value===''?filterArgs.value[0]:[filterArgs.value[0],{maxItems:Number(value)}]);return}
 const next={...options.value};if(value==='')delete next.maxItems;else next.maxItems=Number(value);emit('update:modelValue',['array_unique','array_flatten'].includes(props.name)&&Object.keys(next).length===0?[]:next)
}
function integerMode(mode:string){emit('update:modelValue',mode==='int64'?{representation:'int64',addend:'1'}:1)}
function integerAddend(value:string){
  if(options.value.representation==='int64')update('addend',value.trim().startsWith('{')?parse(value):value);
  else emit('update:modelValue',parse(value));
}
function arrayIndex(index:number,value:string){const args=Array.isArray(props.modelValue)?[...props.modelValue]:[0,100];args[index]=parse(value);emit('update:modelValue',args)}
function sliceIndex(index:number,value:string){const args=Array.isArray(props.modelValue)?[...props.modelValue]:[props.modelValue];if(index===1&&value==='')args.splice(1);else args[index]=Number(value);emit('update:modelValue',args)}
const passwordArgs=computed(()=>Array.isArray(props.modelValue)?props.modelValue:[props.modelValue]);
function setPasswordArg(index:number,value:unknown){const args=[...passwordArgs.value];if(index===1&&value==='validate')args.splice(1);else args[index]=value;emit('update:modelValue',args)}
function setHashAlgorithm(algorithm:string){emit('update:modelValue',algorithm==='argon2id'?{algorithm,memoryKiB:65536,iterations:3,parallelism:1}:{algorithm,cost:16384,blockSize:8,parallelism:1})}
const queryEntries = computed<Array<[string,unknown]>>(() => options.value.query && typeof options.value.query === 'object' && !Array.isArray(options.value.query) ? Object.entries(options.value.query as Record<string,unknown>) : []);
function textQuery(value:string) { if(value.trim().startsWith('{')) { const parsed=parse(value); if(parsed && typeof parsed==='object' && !Array.isArray(parsed) && typeof parsed.template==='string') return parsed; } return value; }
function parseQuery(value:string) { const parsed=parse(value); return parsed && typeof parsed==='object' && !Array.isArray(parsed) ? parsed : value; }
function setQuery(index:number,key:string,value:unknown) { const entries=[...queryEntries.value]; entries[index]=[key,value]; if(new Set(entries.map(([name])=>name)).size!==entries.length)return; update('query',Object.fromEntries(entries)); }
function addQuery() { let n=1; while(queryEntries.value.some(([key])=>key==='param'+n))n++; update('query',Object.fromEntries([...queryEntries.value,['param'+n,'']])); }
</script>
<template>
  <ApiArrayProjectionEditor v-if="name === 'array_map'" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)" />
  <ApiCsvParserEditor v-else-if="name === 'csv_parse'" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)" />
  <ApiJsonSchemaEditor v-else-if="name === 'array_filter'" :model-value="filterArgs[0]" @update:model-value="filterSchema($event)" />
  <ApiTreeRuleEditor v-else-if="name==='tree_inspect' || name==='tree_reindex'" :model-value="modelValue" @update:model-value="emit('update:modelValue',$event)" />
  <template v-else-if="name==='tree_patch'">
    <ApiTreeRuleEditor :model-value="options.inspection" @update:model-value="update('inspection',$event)" />
    <label class="mk-form-field"><span>类型与可改写字段白名单 JSON</span><textarea data-testid="tree-patch-fields" class="mk-form-control" :value="JSON.stringify(options.fields??{},null,2)" @change="update('fields',parse(($event.target as HTMLTextAreaElement).value))"></textarea></label>
    <label class="mk-form-field"><span>映射数量预算</span><input data-testid="tree-max-patches" type="number" min="1" max="10000" class="mk-form-control" :value="options.maxPatches??1000" @change="update('maxPatches',Number(($event.target as HTMLInputElement).value))"></label>
  </template>
  <div class="mk-form-grid" data-testid="structured-processor">
    <template v-if="name==='range_merge'">
      <label class="mk-form-field"><span>范围数量预算</span><input data-testid="range-max-ranges" class="mk-form-control" type="number" min="1" max="10000" :value="options.maxRanges??''" @change="rangeBudget(($event.target as HTMLInputElement).value)"></label>
      <label class="mk-form-check-row"><input data-testid="range-prefix-enabled" type="checkbox" :checked="options.prefix!==undefined" @change="rangePrefixEnabled(($event.target as HTMLInputElement).checked)">从已证明连续前缀推进</label>
      <template v-if="options.prefix!==undefined">
        <label v-if="rangePrefix.template" class="mk-form-field"><span>完整前缀模板 JSON</span><input data-testid="range-prefix-template" class="mk-form-control" :value="JSON.stringify(options.prefix)" @change="update('prefix',parse(($event.target as HTMLInputElement).value))"></label>
        <template v-else><label v-for="field in ['start','through']" :key="field" class="mk-form-field"><span>{{field==='start'?'有效窗口起点':'已证明连续水位'}}（int64文本/模板）</span><input :data-testid="'range-prefix-'+field" class="mk-form-control" :value="format(rangePrefix[field])" @change="rangeEndpoint(field,($event.target as HTMLInputElement).value)"></label></template>
      </template>
      <p>只合并重叠与相邻区间，不填空洞；输入区间与连续前缀的业务真实性由事务DSL复验。</p>
    </template>
    <template v-if="['array_unique','array_sort','array_filter','array_flatten'].includes(name)">
      <label class="mk-form-field"><span>集合数量预算（留空默认 1000）</span><input data-testid="collection-max-items" type="number" min="1" max="10000" class="mk-form-control" :value="name==='array_filter' ? (filterBudget?.maxItems??'') : (options.maxItems??'')" @change="collectionBudget(($event.target as HTMLInputElement).value)"></label>
      <p>数量同时受宿主预算与10000硬限约束；原有字节预算保留。array_filter 的元素 Schema 与集合预算分别存储。</p>
    </template>
    <template v-if="name === 'array_unique'">
      <label class="mk-form-field"><span>去重键 JSON Pointer（每行一个，留空使用标量去重）</span><textarea data-testid="collection-key-pointers" class="mk-form-control" :value="Array.isArray(options.keyPointers)?options.keyPointers.join('\n'):''" @change="uniqueKeys(($event.target as HTMLTextAreaElement).value)"></textarea></label>
      <p>最多8个静态路径；必须存在且为标量，类型敏感。保留首个完整值，不修改原集合；拒绝访问器和原型路径。</p>
    </template>
    <template v-if="name === 'text_match'">
      <label class="mk-form-field"><span>匹配文本或模板</span><input data-testid="text-match-query" class="mk-form-control" :value="format(options.query??'')" @change="update('query',textQuery(($event.target as HTMLInputElement).value))"></label>
      <label class="mk-form-field"><span>匹配方式</span><select data-testid="text-match-mode" class="mk-form-control" :value="options.mode??'contains'" @change="update('mode',($event.target as HTMLSelectElement).value)"><option value="contains">包含字面文本</option><option value="prefix">前缀</option><option value="exact">完全相同</option></select></label>
      <label class="mk-form-field"><span>拼音</span><select data-testid="text-match-phonetic" class="mk-form-control" :value="options.phonetic??'none'" @change="update('phonetic',($event.target as HTMLSelectElement).value)"><option value="none">原文</option><option value="pinyin">无调全拼</option><option value="pinyin_surname">姓名全拼（姓氏读音）</option></select></label>
      <label class="mk-form-field"><span>Unicode 规范化</span><select data-testid="text-match-normalization" class="mk-form-control" :value="options.normalization??'NFC'" @change="update('normalization',($event.target as HTMLSelectElement).value)"><option value="NFC">NFC（保留兼容字符区别）</option><option value="NFKC">NFKC（合并兼容字符）</option></select></label>
      <label class="mk-form-field"><span>区分大小写</span><input data-testid="text-match-case-sensitive" type="checkbox" :checked="options.caseSensitive===true" @change="update('caseSensitive',($event.target as HTMLInputElement).checked)"></label>
      <p>按字面匹配，不执行正则。查询最多256字符，原文4096字符，拼音输入512字符；全拼忽略空白，ü等同v，不生成首字母缩写。</p>
    </template>
    <template v-if="name === 'array_join'">
      <label class="mk-form-field"><span>文本分隔符</span><input data-testid="array-join-separator" class="mk-form-control" :value="options.separator??','" @change="update('separator',($event.target as HTMLInputElement).value)"></label>
      <label class="mk-form-field"><span>单项码点上限（留空默认 4096）</span><input data-testid="array-join-max-item-codepoints" class="mk-form-control" type="number" min="1" max="10000" step="1" :value="options.maxItemCodepoints??''" @change="joinItemBudget(($event.target as HTMLInputElement).value)"></label>
      <p>仅接收密集文本数组；最多1000项、每项默认4096码点（可配置1至10000）、分隔符64码点、结果1 MiB。空数组返回空文本。</p>
    </template>
    <template v-if="name === 'time_range'">
      <label class="mk-form-field"><span>区间操作</span><select data-testid="time-range-operation" class="mk-form-control" :value="options.operation??'shift_end'" @change="update('operation',($event.target as HTMLSelectElement).value)"><option value="shift_end">保留跨度，移动结束位置</option></select></label>
      <label class="mk-form-field"><span>新结束日期、时间或模板</span><input data-testid="time-range-end" class="mk-form-control" :value="format(options.end)" @change="update('end',parse(($event.target as HTMLInputElement).value))"></label>
    </template>
    <template v-if="name === 'recurrence_expand'">
      <label class="mk-form-field"><span>无效日期策略</span><select data-testid="recurrence-invalid-day" class="mk-form-control" :value="options.invalidDay" @change="update('invalidDay',($event.target as HTMLSelectElement).value)"><option value="skip">跳过不存在的日期</option><option value="constrain">夹至当月末日</option></select></label>
      <label v-for="key in ['from','to','cursor']" :key="key" class="mk-form-field"><span>{{ {from:'窗口开始（包含）',to:'窗口结束（不含）',cursor:'可信续算游标'}[key] }} / 模板</span><input :data-testid="'recurrence-'+key" class="mk-form-control" :value="options[key]===undefined?'':format(options[key])" @change="recurrenceOptional(key,($event.target as HTMLInputElement).value)"></label>
      <label class="mk-form-field"><span>每页最多实例（1–1000）</span><input data-testid="recurrence-limit" class="mk-form-control" type="number" min="1" max="1000" :value="options.limit??100" @change="update('limit',Number(($event.target as HTMLInputElement).value))"></label>
      <label class="mk-form-field"><span>最多扫描周期（1–2000）</span><input data-testid="recurrence-periods" class="mk-form-control" type="number" min="1" max="2000" :value="options.maxPeriods??256" @change="update('maxPeriods',Number(($event.target as HTMLInputElement).value))"></label>
      <p>输入为 anchor、timeZone、frequency、interval 和可选日期规则。日期窗口使用 YYYY-MM-DD，定时窗口使用明确时间点。nextCursor 非空表示仍需继续扫描。</p>
    </template>
    <template v-if="name === 'number_check'">
      <label class="mk-form-field"><span>数字校验模式</span><select data-testid="number-check-mode" class="mk-form-control" :value="options.mode??'legacy'" @change="emit('update:modelValue', {mode: ($event.target as HTMLSelectElement).value})"><option value="json-safe">JSON 数字精度保护</option><option value="legacy">有限数字（兼容旧配置）</option></select></label>
      <p>精度保护接受十进制文本，拒绝转换后的值改变；原值保持不变。需要任意精度时使用十进制字符串契约。</p>
    </template>
    <template v-if="name === 'url_query'">
      <div v-for="([key,value],index) in queryEntries" :key="index" class="mk-form-grid" :data-testid="`url-query-row-${index}`">
        <label class="mk-form-field"><span>查询参数名称</span><input class="mk-form-control" data-testid="url-query-key" :value="key" @change="setQuery(index,($event.target as HTMLInputElement).value,value)"></label>
        <label class="mk-form-field"><span>字符串值或模板</span><input class="mk-form-control" data-testid="url-query-value" :value="format(value)" @change="setQuery(index,key,parseQuery(($event.target as HTMLInputElement).value))"></label>
        <button class="mk-form-button" type="button" @click="update('query',Object.fromEntries(queryEntries.filter((_,i)=>i!==index)))">删除查询参数</button>
      </div>
      <button data-testid="url-query-add" class="mk-form-button" type="button" @click="addQuery">添加查询参数</button>
    </template>
    <template v-if="name === 'datetime_diff'">
      <label class="mk-form-field"><span>时间差单位</span><select class="mk-form-control" data-testid="datetime-diff-unit" :value="options.unit??'seconds'" @change="update('unit',($event.target as HTMLSelectElement).value)"><option value="seconds">完整秒数</option><option value="days">固定 UTC 天数（86400 秒）</option></select></label>
      <label class="mk-form-field"><span>起始时间或模板</span><input class="mk-form-control" data-testid="datetime-diff-from" :value="format(options.from)" @change="update('from',parse(($event.target as HTMLInputElement).value))"></label>
    </template>
    <template v-if="name === 'hash_make'">
      <label class="mk-form-field"><span>密码算法</span><select data-testid="hash-algorithm" class="mk-form-control" :value="options.algorithm??'scrypt'" @change="setHashAlgorithm(($event.target as HTMLSelectElement).value)"><option value="argon2id">Argon2id</option><option value="scrypt">scrypt（兼容）</option></select></label>
      <template v-if="options.algorithm==='argon2id'">
        <label class="mk-form-field"><span>内存 KiB（19456–65536）</span><input data-testid="hash-memory" class="mk-form-control" type="number" min="19456" max="65536" :value="options.memoryKiB??65536" @change="update('memoryKiB',Number(($event.target as HTMLInputElement).value))"></label>
        <label class="mk-form-field"><span>迭代（2–6）</span><input data-testid="hash-iterations" class="mk-form-control" type="number" min="2" max="6" :value="options.iterations??3" @change="update('iterations',Number(($event.target as HTMLInputElement).value))"></label>
      </template>
      <template v-else><label class="mk-form-field"><span>scrypt N（二次幂，16384–131072）</span><input data-testid="hash-cost" class="mk-form-control" type="number" :value="options.cost??16384" @change="update('cost',Number(($event.target as HTMLInputElement).value))"></label></template>
      <label class="mk-form-field"><span>并行参数（1–4）</span><input data-testid="hash-parallelism" class="mk-form-control" type="number" min="1" max="4" :value="options.parallelism??1" @change="update('parallelism',Number(($event.target as HTMLInputElement).value))"></label>
    </template>
    <template v-if="name === 'hash_check'">
      <label class="mk-form-field"><span>明文密码模板</span><input data-testid="hash-password" class="mk-form-control" :value="format(passwordArgs[0])" @change="setPasswordArg(0,parse(($event.target as HTMLInputElement).value))"></label>
      <label class="mk-form-field"><span>校验结果</span><select data-testid="hash-check-mode" class="mk-form-control" :value="passwordArgs[1]??'validate'" @change="setPasswordArg(1,($event.target as HTMLSelectElement).value)"><option value="validate">验证失败抛出；成功返回原 hash</option><option value="test">返回匹配布尔值</option></select></label>
    </template>
    <template v-if="name === 'integer_add'">
      <label class="mk-form-field"><span>整数表示</span><select data-testid="integer-add-mode" class="mk-form-control" :value="options.representation??'number'" @change="integerMode(($event.target as HTMLSelectElement).value)"><option value="number">安全整数 number</option><option value="int64">64 位十进制字符串</option></select></label>
      <label class="mk-form-field"><span>加数或模板</span><input data-testid="integer-add-addend" class="mk-form-control" :value="format(options.representation==='int64'?options.addend:modelValue)" @change="integerAddend(($event.target as HTMLInputElement).value)"></label>
      <p v-if="options.representation==='int64'">输入、加数与结果使用十进制字符串，超出有符号 64 位范围时拒绝执行。</p>
    </template>
    <template v-if="name === 'array_slice'">
      <label v-for="(label,index) in ['起始索引（整数或模板）','数量（1–1000）']" :key="index" class="mk-form-field"><span>{{ label }}</span><input :data-testid="`array-slice-index-${index}`" class="mk-form-control" :value="format(Array.isArray(modelValue)?modelValue[index]:undefined)" @change="arrayIndex(index,($event.target as HTMLInputElement).value)"></label>
    </template>
    <template v-if="name === 'string_slice'">
      <label v-for="(label,index) in ['起始码点','结束码点（可选）']" :key="index" class="mk-form-field"><span>{{ label }}</span><input :data-testid="`slice-index-${index}`" type="number" class="mk-form-control" :value="Array.isArray(modelValue)?modelValue[index]:(index===0?modelValue:'')" @change="sliceIndex(index,($event.target as HTMLInputElement).value)"></label>
    </template>
    <template v-if="name === 'array_sort'">
      <div v-for="(key,index) in sortKeys" :key="index" class="mk-form-grid" :data-testid="`sort-key-${index}`">
        <label class="mk-form-field"><span>JSON Pointer</span><input class="mk-form-control" :value="key.pointer" @change="sortKey(index,'pointer',($event.target as HTMLInputElement).value)"></label>
        <label class="mk-form-field"><span>类型</span><select class="mk-form-control" :value="key.type" @change="sortKey(index,'type',($event.target as HTMLSelectElement).value)"><option v-for="type in ['string','number','integer','datetime']" :key="type" :value="type">{{ type }}</option></select></label>
        <label class="mk-form-field"><span>方向</span><select class="mk-form-control" :value="key.direction??'asc'" @change="sortKey(index,'direction',($event.target as HTMLSelectElement).value)"><option value="asc">升序</option><option value="desc">降序</option></select></label>
        <label class="mk-form-field"><span>空值</span><select class="mk-form-control" :value="key.nulls??'last'" @change="sortKey(index,'nulls',($event.target as HTMLSelectElement).value)"><option value="last">末尾</option><option value="first">开头</option></select></label>
        <button class="mk-form-button" type="button" @click="update('keys',sortKeys.filter((_,i)=>i!==index))">删除排序字段</button>
      </div>
      <button type="button" class="mk-form-button" @click="update('keys',[...sortKeys,{pointer:'',type:'string'}])">添加排序字段</button>
    </template>
    <template v-if="name === 'policy_evaluate'">
      <div v-for="(reducer,key) in reducers" :key="key" class="mk-form-grid" :data-testid="`policy-reducer-${key}`">
        <label class="mk-form-field"><span>字段</span><input class="mk-form-control" :value="key" @change="renameReducer(String(key),($event.target as HTMLInputElement).value)"></label>
        <label class="mk-form-field"><span>同层归并</span><select class="mk-form-control" :value="reducerKind(reducer)" @change="setReducer(String(key),($event.target as HTMLSelectElement).value==='rank'?{kind:'rank',order:['low','high']}:($event.target as HTMLSelectElement).value)"><option v-for="kind in ['min','max','all','any','intersection','union','rank']" :key="kind" :value="kind">{{ kind }}</option></select></label>
        <template v-if="reducerKind(reducer)==='rank'">
          <label class="mk-form-field"><span>强度顺序（弱到强，逗号分隔）</span><input class="mk-form-control" :value="reducerOrder(reducer)" @change="setReducer(String(key),{...(reducer as object),order:($event.target as HTMLInputElement).value.split(',').map(v=>v.trim()).filter(Boolean)})"></label>
          <label class="mk-form-field"><span>选择方向</span><select class="mk-form-control" :value="reducerDirection(reducer)" @change="setReducer(String(key),{...(reducer as object),direction:($event.target as HTMLSelectElement).value})"><option value="max">更强</option><option value="min">更弱</option></select></label>
        </template>
        <button type="button" class="mk-form-button" @click="removeReducer(String(key))">删除规则</button>
      </div>
      <button type="button" data-testid="policy-add-reducer" class="mk-form-button" @click="addReducer">添加归并字段</button>
    </template>
    <template v-if="name === 'compare'">
      <label class="mk-form-field"><span>比较运算</span><select data-testid="compare-operator" class="mk-form-control" :value="options.operator ?? 'eq'" @change="update('operator', ($event.target as HTMLSelectElement).value)"><option v-for="op in ['eq','ne','gt','ge','lt','le']" :key="op" :value="op">{{ op }}</option></select></label>
      <label class="mk-form-field"><span>比较类型</span><select data-testid="compare-type" class="mk-form-control" :value="options.type ?? 'strict'" @change="update('type', ($event.target as HTMLSelectElement).value)"><option value="strict">严格标量</option><option value="integer">精确整数</option><option value="datetime">时间点</option></select></label>
      <label class="mk-form-field"><span>比较值 / 模板（字符串数字请加引号）</span><input data-testid="compare-value" class="mk-form-control" :value="JSON.stringify(options.value ?? '')" @change="update('value', parse(($event.target as HTMLInputElement).value))"></label>
    </template>
    <template v-if="name === 'regex'">
      <label class="mk-form-field"><span>正则表达式</span><input data-testid="regex-pattern" class="mk-form-control" :value="Array.isArray(modelValue) ? modelValue[0] : modelValue" @change="emit('update:modelValue', [($event.target as HTMLInputElement).value, ...(Array.isArray(modelValue) && modelValue[1] === 'test' ? ['test'] : [])])"></label>
      <label class="mk-form-field"><span>不匹配时</span><select data-testid="regex-mode" class="mk-form-control" :value="Array.isArray(modelValue) && modelValue[1] === 'test' ? 'test' : 'validate'" @change="emit('update:modelValue', [Array.isArray(modelValue) ? modelValue[0] : modelValue, ...(($event.target as HTMLSelectElement).value === 'test' ? ['test'] : [])])"><option value="validate">抛出校验错误</option><option value="test">返回布尔值</option></select></label>
    </template>
    <template v-if="name === 'datetime_normalize'">
      <label class="mk-form-field"><span>时间输出</span><select data-testid="datetime-format" class="mk-form-control" :value="options.format??'utc'" @change="datetimeMode(($event.target as HTMLSelectElement).value)"><option value="utc">UTC 时间点</option><option value="local_date">IANA 当地日期</option><option value="local_datetime">IANA 当地时间（纳秒）</option></select></label>
      <label v-if="options.format==='local_date'||options.format==='local_datetime'" class="mk-form-field"><span>IANA 时区或模板</span><input data-testid="datetime-zone" class="mk-form-control" :value="format(options.timeZone)" @change="update('timeZone',parse(($event.target as HTMLInputElement).value))"></label>
      <label class="mk-form-field"><span>时间偏移方式</span><select data-testid="datetime-shift-mode" class="mk-form-control" :value="Object.prototype.hasOwnProperty.call(options,'subtractDays')?'days':Object.prototype.hasOwnProperty.call(options,'subtractMinutes')?'minutes':'seconds'" @change="datetimeShiftMode(($event.target as HTMLSelectElement).value)"><option value="seconds">增加秒数</option><option value="days">减去 UTC 固定天数</option><option value="minutes">减去分钟数</option></select></label>
      <label v-if="Object.prototype.hasOwnProperty.call(options,'subtractDays')" class="mk-form-field"><span>减去天数或模板（非负整数，每天86400秒）</span><input data-testid="datetime-subtract-days" class="mk-form-control" :value="format(options.subtractDays)" @change="update('subtractDays',parse(($event.target as HTMLInputElement).value))"></label>
      <label v-else-if="Object.prototype.hasOwnProperty.call(options,'subtractMinutes')" class="mk-form-field"><span>减去分钟数或模板（非负整数）</span><input data-testid="datetime-subtract-minutes" class="mk-form-control" :value="format(options.subtractMinutes)" @change="update('subtractMinutes',parse(($event.target as HTMLInputElement).value))"></label>
      <label v-else class="mk-form-field"><span>偏移秒数</span><input data-testid="datetime-offset" type="number" class="mk-form-control" :value="options.offsetSeconds ?? 0" @change="update('offsetSeconds', Number(($event.target as HTMLInputElement).value))"></label>
      <label v-if="!options.format||options.format==='utc'" class="mk-form-field"><span>UTC 时间精度</span><select data-testid="datetime-precision" class="mk-form-control" :value="options.precision??'millisecond'" @change="update('precision',($event.target as HTMLSelectElement).value)"><option value="millisecond">毫秒（兼容）</option><option value="microsecond">微秒</option><option value="nanosecond">纳秒</option></select></label>
      <label v-if="!options.format||options.format==='utc'" class="mk-form-field"><span>UTC 固定窗口秒数（留空不对齐）</span><input data-testid="datetime-floor" type="number" min="1" max="86400" class="mk-form-control" :value="options.floorSeconds ?? ''" @change="datetimeFloor(($event.target as HTMLInputElement).value)"></label>
    </template>
    <template v-if="name === 'crdt_reset'">
      <label class="mk-form-field"><span>复制时重建块 ID</span><input data-testid="crdt-regenerate" type="checkbox" :checked="options.regenerate === true" @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked ? {regenerate:true,mapping:[]} : {})" /></label>
      <label v-if="options.regenerate" class="mk-form-field"><span>附件映射 [{from,to}] 或模板</span><textarea class="mk-form-control" data-testid="crdt-mapping" :value="format(options.mapping ?? [])" @change="update('mapping', parse(($event.target as HTMLTextAreaElement).value))" /></label>
    </template>
    <template v-if="name === 'content_text_projection'">
      <label class="mk-form-field"><span>最大码点数</span><input class="mk-form-control" type="number" min="1" max="260000" data-testid="projection-limit" :value="Number(options.maxCodepoints ?? 260000)" @change="recurrenceOptional('maxCodepoints',($event.target as HTMLInputElement).value)" /></label>
      <label class="mk-form-field"><span>定位查询词或模板</span><input class="mk-form-control" data-testid="projection-query" :value="format(options.query ?? '')" @change="update('query',($event.target as HTMLInputElement).value.startsWith('{')?parse(($event.target as HTMLInputElement).value):($event.target as HTMLInputElement).value)" /></label>
    </template>
    <template v-if="name === 'binary_codec'">
      <label class="mk-form-field"><span>字节预算</span><input class="mk-form-control" type="number" min="1" max="16777216" data-testid="codec-budget" :value="Number(options.maxBytes ?? 1048576)" @change="recurrenceOptional('maxBytes',($event.target as HTMLInputElement).value)" /></label>
      <label v-for="key in ['from', 'to']" :key="key" class="mk-form-field"><span>{{ key === 'from' ? '输入编码' : '输出编码' }}</span><select :data-testid="`codec-${key}`" class="mk-form-control" :value="options[key]" @change="update(key, ($event.target as HTMLSelectElement).value)"><option v-for="encoding in ['utf8','base64','base64url','hex','bytes']" :key="encoding" :value="encoding">{{ encoding }}</option></select></label>
    </template>
    <template v-if="name === 'url_path'">
      <label class="mk-form-field"><span>允许的路径前缀（逗号分隔）</span><input data-testid="path-prefixes" class="mk-form-control" :value="(options.allowedPrefixes as string[] || []).join(', ')" @change="update('allowedPrefixes', ($event.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean))"></label>
      <label class="mk-form-field"><span>安全默认路径</span><input data-testid="path-fallback" class="mk-form-control" :value="format(options.fallback ?? '/')" @change="update('fallback', ($event.target as HTMLInputElement).value)"></label>
    </template>
  </div>
</template>
