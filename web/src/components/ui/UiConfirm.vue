<template>
  <Teleport to="body">
    <Transition name="confirm">
      <div v-if="visible" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="fixed inset-0 bg-black/40 backdrop-blur-sm" />
        <div class="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6">
          <h3 class="text-lg font-semibold text-gray-900 mb-2">{{ title }}</h3>
          <p class="text-gray-600 text-sm mb-6">{{ content }}</p>
          <div class="flex justify-end gap-3">
            <button @click="onCancel"
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition">
              取消
            </button>
            <button @click="onOk"
              class="px-4 py-2 text-sm font-medium text-white bg-red-500 rounded-lg hover:bg-red-600 transition">
              确定
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref } from "vue";

const visible = ref(false);
const title = ref("");
const content = ref("");
let resolveFn = null;

function open(opts) {
  title.value = opts.title || "确认";
  content.value = opts.content || "";
  visible.value = true;
  return new Promise((resolve) => { resolveFn = resolve; });
}

function onOk() { visible.value = false; resolveFn?.(true); }
function onCancel() { visible.value = false; resolveFn?.(false); }

defineExpose({ open });
</script>

<style scoped>
.confirm-enter-active,
.confirm-leave-active {
  transition: opacity 0.2s ease;
}
.confirm-enter-from,
.confirm-leave-to {
  opacity: 0;
}
</style>
