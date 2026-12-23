<script setup lang="ts">
import {computed} from 'vue';
const props=defineProps<{modelValue:unknown}>();
const emit=defineEmits<{(event:'update:modelValue',value:unknown):void}>();
const options=computed(()=>props.modelValue&&typeof props.modelValue==='object'&&!Array.isArray(props.modelValue)?props.modelValue as Record<string,unknown>:{});
function update(name:string,value:unknown){emit('update:modelValue',{...options.value,[name]:value})}
function json(name:string,value:string){try{update(name,JSON.parse(value))}catch{update(name,value)}}
const defaults={maxNodes:1000,maxDepth:8,maxBytes:131072,maxTextCodepoints:10000};
</script>
<template>
 <div data-testid="tree-rule-editor" class="mk-form-grid">
  <label v-for="field in ['idKey','typeKey']" :key="field" class="mk-form-field"><span>{{field==='idKey'?'节点ID字段':'节点类型字段'}}</span><input :data-testid="'tree-'+field" class="mk-form-control" :value="options[field]??''" @change="update(field,($event.target as HTMLInputElement).value)"></label>
  <label v-for="(fallback,field) in defaults" :key="field" class="mk-form-field"><span>{{field}}</span><input :data-testid="'tree-'+field" type="number" class="mk-form-control" :value="options[field]??fallback" @change="update(field,Number(($event.target as HTMLInputElement).value))"></label>
  <label v-for="field in ['types','collections']" :key="field" class="mk-form-field"><span>{{field==='types'?'节点类型：textKeys / urlKeys / visible':'采集组：types / fields / maxItems'}} JSON</span><textarea :data-testid="'tree-'+field" class="mk-form-control" :value="typeof options[field]==='string'?options[field]:JSON.stringify(options[field]??{},null,2)" @change="json(field,($event.target as HTMLTextAreaElement).value)"></textarea></label>
  <p>规则与资源预算必须静态。先用 schema_check 校验正文形状；节点深度只在含ID的对象上递增。采集结果是事实，不代表业务授权。</p>
 </div>
</template>
