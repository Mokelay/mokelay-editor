<script setup lang="ts">
const props=defineProps<{modelValue:Record<string,unknown>;readonly?:boolean}>();
const emit=defineEmits<{'update:modelValue':[value:Record<string,unknown>]}>();
function display(value:unknown){return typeof value==='string'?value:value===undefined?'':JSON.stringify(value);}
function edit(key:string,value:string){let parsed:unknown=value;try{parsed=JSON.parse(value);}catch{}emit('update:modelValue',{...props.modelValue,[key]:parsed});}
</script>
<template>
  <div class="dns-inputs">
    <label v-for="field in [{key:'resolverRef',label:'宿主批准的解析器引用'},{key:'name',label:'DNS 名称 / 模板'}]" :key="field.key" class="builder-field mk-form-field">
      <span>{{field.label}}</span><input :data-testid="`dns-${field.key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue[field.key])" @input="edit(field.key,($event.target as HTMLInputElement).value)">
    </label>
    <label class="builder-field mk-form-field"><span>记录类型</span><select data-testid="dns-recordType" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.recordType ?? 'TXT'" @change="edit('recordType',($event.target as HTMLSelectElement).value)"><option value="TXT">TXT</option></select></label>
    <p>超时、记录数与响应大小由宿主限制。预览不发送 DNS 查询；验证域名需运行真实接口。</p>
  </div>
</template>
<style scoped>.dns-inputs{display:grid;gap:12px}p{margin:0;font-size:12px;color:#64748b}</style>
