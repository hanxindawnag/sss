<template>
  <div class="space-y-6">
    <!-- 手动录入 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">手动录入学习记录</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <div>
          <label class="block text-xs text-gray-500 mb-1">科目 *</label>
          <select v-model="manual.subjectId"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
            <option :value="null" disabled>必填</option>
            <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-gray-500 mb-1">任务</label>
          <select v-model="manual.taskId"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
            <option :value="null">可选</option>
            <option v-for="t in tasks" :key="t.id" :value="t.id">{{ t.title }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-gray-500 mb-1">开始时间</label>
          <input type="datetime-local" v-model="manual.startTime"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-xs text-gray-500 mb-1">结束时间</label>
          <input type="datetime-local" v-model="manual.endTime"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
      </div>
      <div class="mb-4">
        <label class="block text-xs text-gray-500 mb-1">任务内容</label>
        <input v-model="manual.taskContent"
          class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
      </div>
      <div class="mb-4">
        <label class="block text-xs text-gray-500 mb-1">备注</label>
        <textarea v-model="manual.note" rows="2"
          class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none"></textarea>
      </div>
      <div class="flex items-center gap-4">
        <button @click="manual.isWeighted = !manual.isWeighted"
          :class="['relative inline-flex h-6 w-11 items-center rounded-full transition-colors', manual.isWeighted ? 'bg-indigo-500' : 'bg-gray-300']">
          <span :class="['inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow', manual.isWeighted ? 'translate-x-6' : 'translate-x-1']" />
        </button>
        <span class="text-sm text-gray-600">{{ manual.isWeighted ? '加权' : '不加权' }}</span>
        <button @click="submitManual"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">
          提交
        </button>
      </div>
    </div>

    <!-- 筛选 -->
    <div class="bg-white rounded-2xl shadow-sm p-5">
      <div class="flex flex-wrap items-center gap-3">
        <input type="date" v-model="filters.fromDate"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <span class="text-gray-400">~</span>
        <input type="date" v-model="filters.toDate"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <select v-model="filters.subjectId"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
          <option :value="null">全部科目</option>
          <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <button @click="loadSessions"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">
          查询
        </button>
      </div>
    </div>

    <!-- 记录列表 -->
    <div class="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div class="px-6 py-4 border-b border-gray-100">
        <h2 class="text-lg font-semibold text-gray-900">学习记录列表</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50/50">
              <th class="text-left px-6 py-3 font-medium text-gray-500">科目</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">任务</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">内容</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-24">时长(分)</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-20">加权</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">来源</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">开始时间</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-20">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(record, index) in pagedSessions" :key="record.id" class="border-b border-gray-50 hover:bg-gray-50/50 transition">
              <td class="px-6 py-4 text-gray-900">{{ record.subjectName }}</td>
              <td class="px-6 py-4 text-gray-600">{{ record.taskTitle || '-' }}</td>
              <td class="px-6 py-4 text-gray-600">{{ record.taskContent || '-' }}</td>
              <td class="px-6 py-4 text-gray-900 font-medium">{{ record.durationMinutes }}</td>
              <td class="px-6 py-4">
                <span :class="['px-2 py-0.5 text-xs font-medium rounded-full', record.isWeighted ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700']">
                  {{ record.isWeighted ? '是' : '否' }}
                </span>
              </td>
              <td class="px-6 py-4 text-gray-600">{{ record.source }}</td>
              <td class="px-6 py-4 text-gray-600">{{ formatStartTime(record, index) }}</td>
              <td class="px-6 py-4">
                <button @click="removeSession(record.id)"
                  class="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- 分页 -->
      <div class="flex items-center justify-between px-6 py-3 border-t border-gray-100 bg-gray-50/30">
        <span class="text-sm text-gray-500">共 {{ sessions.length }} 条记录</span>
        <div class="flex items-center gap-2">
          <select v-model.number="pageSize"
            class="px-2 py-1 text-sm border border-gray-200 rounded-lg bg-white outline-none">
            <option :value="5">5条/页</option>
            <option :value="10">10条/页</option>
            <option :value="20">20条/页</option>
            <option :value="50">50条/页</option>
          </select>
          <button @click="currentPage = Math.max(1, currentPage - 1)" :disabled="currentPage <= 1"
            class="px-3 py-1 text-sm text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition">上一页</button>
          <span class="text-sm text-gray-600">{{ currentPage }} / {{ totalPages }}</span>
          <button @click="currentPage = Math.min(totalPages, currentPage + 1)" :disabled="currentPage >= totalPages"
            class="px-3 py-1 text-sm text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition">下一页</button>
        </div>
      </div>
    </div>

    <!-- 确认删除弹窗 -->
    <UiConfirm ref="confirmRef" />
  </div>
</template>

<script setup>
import dayjs from "dayjs";
import { computed, onMounted, ref } from "vue";
import { message } from "../utils/toast";
import UiConfirm from "../components/ui/UiConfirm.vue";
import { createSession, deleteSession, fetchSessions, fetchSubjects, fetchTasks } from "../api/client";

const subjects = ref([]);
const tasks = ref([]);
const sessions = ref([]);
const confirmRef = ref(null);

const currentPage = ref(1);
const pageSize = ref(10);

const totalPages = computed(() => Math.max(1, Math.ceil(sessions.value.length / pageSize.value)));
const pagedSessions = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return sessions.value.slice(start, start + pageSize.value);
});

const manual = ref({
  subjectId: null,
  taskId: null,
  taskContent: "",
  startTime: dayjs().subtract(25, "minute").format("YYYY-MM-DDTHH:mm"),
  endTime: dayjs().format("YYYY-MM-DDTHH:mm"),
  note: "",
  isWeighted: true,
});

function formatStartTime(record, index) {
  const t = record.startTime;
  if (!t) return "-";
  const full = dayjs(t).format("YYYY-MM-DD HH:mm:ss");
  if (index > 0) {
    const prevDate = dayjs(pagedSessions.value[index - 1].startTime).format("YYYY-MM-DD");
    const curDate = dayjs(t).format("YYYY-MM-DD");
    if (prevDate === curDate) return dayjs(t).format("HH:mm:ss");
  }
  return full;
}

const filters = ref({
  fromDate: dayjs().subtract(6, "day").format("YYYY-MM-DD"),
  toDate: dayjs().format("YYYY-MM-DD"),
  subjectId: null,
});

async function loadMeta() {
  const [subjectRes, taskRes] = await Promise.all([fetchSubjects(), fetchTasks()]);
  subjects.value = subjectRes.data.items || [];
  tasks.value = taskRes.data.items || [];
}

async function loadSessions() {
  const params = {
    from: filters.value.fromDate,
    to: filters.value.toDate,
    subjectId: filters.value.subjectId || undefined,
  };
  const sessionRes = await fetchSessions(params);
  sessions.value = sessionRes.data.items || [];
  currentPage.value = 1;
}

async function submitManual() {
  if (!manual.value.subjectId) return message.warning("请选择科目");
  await createSession({
    subjectId: manual.value.subjectId,
    taskId: manual.value.taskId,
    taskContent: manual.value.taskContent,
    startTime: new Date(manual.value.startTime).toISOString(),
    endTime: new Date(manual.value.endTime).toISOString(),
    note: manual.value.note,
    source: "manual",
    isWeighted: manual.value.isWeighted,
  });
  await loadSessions();
  message.success("保存成功");
}

async function removeSession(id) {
  const ok = await confirmRef.value.open({
    title: "确认删除",
    content: "删除后不可恢复，确定要删除这条学习记录吗？",
  });
  if (ok) {
    await deleteSession(id);
    await loadSessions();
    message.success("已删除");
  }
}

onMounted(async () => {
  await loadMeta();
  await loadSessions();
});
</script>
