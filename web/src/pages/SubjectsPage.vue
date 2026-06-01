<template>
  <div class="space-y-6">
    <!-- 新增科目 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">新增科目</h2>
      <div class="flex items-center gap-3">
        <input v-model="name" placeholder="请输入科目名称"
          class="w-64 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <button @click="add"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">
          创建
        </button>
      </div>
    </div>

    <!-- 科目列表 -->
    <div class="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div class="px-6 py-4 border-b border-gray-100">
        <h2 class="text-lg font-semibold text-gray-900">科目列表</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50/50">
              <th class="text-left px-6 py-3 font-medium text-gray-500">科目名称</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-40">难度等级</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-72">学时进度</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-40">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in subjects" :key="record.id" class="border-b border-gray-50 hover:bg-gray-50/50 transition">
              <td class="px-6 py-4 text-gray-900 font-medium">{{ record.name }}</td>
              <td class="px-6 py-4">
                <div class="flex gap-1">
                  <span v-for="i in 5" :key="i" :class="[
                    'text-lg cursor-default',
                    i <= record.estimatedDifficultyLevel ? 'text-amber-400' : 'text-gray-200'
                  ]">&#9733;</span>
                </div>
              </td>
              <td class="px-6 py-4">
                <div class="min-w-[240px]">
                  <div class="flex justify-between text-xs text-gray-500 mb-1">
                    <span>{{ toHours(record.totalDurationMinutes) }} / {{ toHours(record.targetDurationMinutes) }} 小时</span>
                    <span>{{ completionPercent(record) }}%</span>
                  </div>
                  <div class="seg-progress-bar" :title="segTooltip(record)">
                    <template v-for="(seg, i) in record.segments" :key="seg.id">
                      <div
                        class="seg-progress-item"
                        :title="segTitle(seg)"
                        :style="{
                          left: segLeft(record, i) + '%',
                          width: Math.max(segWidth(record, seg), 0.3) + '%',
                          background: seg.isWeighted ? '#faad14' : '#52c41a'
                        }"
                      />
                    </template>
                    <template v-if="!record.segments || record.segments.length === 0">
                      <div class="absolute inset-0 flex items-center justify-center text-[11px] text-gray-400">暂无记录</div>
                    </template>
                  </div>
                </div>
              </td>
              <td class="px-6 py-4">
                <div class="flex gap-2">
                  <button @click="openEdit(record)"
                    class="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition">设置</button>
                  <button @click="remove(record.id)"
                    class="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <UiModal v-model:open="modalVisible" title="编辑科目设置" okText="保存" cancelText="取消" @ok="saveEdit">
      <div class="space-y-4 mt-2">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">科目名称</label>
          <input v-model="editForm.name"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">目标学时（小时）</label>
          <input type="number" v-model.number="editForm.targetHours" min="0" max="10000" step="0.1"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">难度等级（1-5）</label>
          <div class="flex items-center gap-2">
            <div class="flex gap-1">
              <span v-for="i in 5" :key="i"
                @click="editForm.difficultyLevel = i"
                :class="['text-2xl cursor-pointer transition', i <= editForm.difficultyLevel ? 'text-amber-400' : 'text-gray-200 hover:text-amber-200']">&#9733;</span>
            </div>
            <span class="text-sm text-gray-500">{{ DIFFICULTY_LABELS[editForm.difficultyLevel] }}</span>
          </div>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { message } from "../utils/toast";
import UiModal from "../components/ui/UiModal.vue";
import {
  createSubject,
  deleteSubject,
  fetchProgressSegments,
  updateSubject,
  updateSubjectDifficulty,
  updateSubjectTarget,
} from "../api/client";

const DIFFICULTY_LABELS = { 1: "简单", 2: "较简单", 3: "中等", 4: "较难", 5: "困难" };

const subjects = ref([]);
const name = ref("");
const modalVisible = ref(false);
const editingId = ref(null);
const editForm = ref({ name: "", targetHours: 0, difficultyLevel: 1 });

function toHours(minutes) {
  return Number((minutes / 60).toFixed(1));
}

function completionPercent(record) {
  if (!record.targetDurationMinutes) return 0;
  return Math.min(100, Math.round((record.totalDurationMinutes / record.targetDurationMinutes) * 100));
}

const SEG_GAP_PCT = 1.2;

function segLeft(record, index) {
  const n = record.segments.length;
  if (n === 0) return 0;
  let cum = 0;
  for (let i = 0; i < index; i++) {
    cum += record.segments[i].weightedDurationMinutes;
  }
  const totalWeighted = record.segments.reduce((s, x) => s + (x.weightedDurationMinutes || 0), 0);
  if (!totalWeighted) return 0;
  const availPct = Math.max(1, 100 - Math.max(0, n - 1) * SEG_GAP_PCT);
  return (cum / totalWeighted) * availPct + index * SEG_GAP_PCT;
}

function segWidth(record, seg) {
  const n = record.segments.length;
  if (!n) return 0;
  const totalWeighted = record.segments.reduce((s, x) => s + (x.weightedDurationMinutes || 0), 0);
  if (!totalWeighted) return 0;
  const availPct = Math.max(1, 100 - Math.max(0, n - 1) * SEG_GAP_PCT);
  return (seg.weightedDurationMinutes / totalWeighted) * availPct;
}

function formatTime(time) {
  if (!time) return "";
  const d = new Date(time);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function weightReason(seg) {
  if (!seg.isWeighted || seg.durationMinutes === 0) return "无加成";
  const ratio = seg.weightedDurationMinutes / seg.durationMinutes;
  if (ratio > 1.05) return `连续学习×${ratio.toFixed(2)}`;
  return "无加成倍率";
}

function segTitle(seg) {
  let text = `学习开始：${formatTime(seg.startTime)}\n学习时长：${seg.durationMinutes} 分钟\n`;
  if (seg.isWeighted) {
    text += `加权后（${weightReason(seg)}）：${seg.weightedDurationMinutes} 分钟`;
  } else {
    text += "未加权";
  }
  return text;
}

function segTooltip(record) {
  return `${completionPercent(record)}% 完成`;
}

async function load() {
  const res = await fetchProgressSegments();
  subjects.value = (res.data.items || []).map((item) => ({
    id: item.subjectId,
    name: item.subjectName,
    totalDurationMinutes: item.totalDurationMinutes,
    targetDurationMinutes: item.targetDurationMinutes,
    estimatedDifficultyLevel: item.estimatedDifficultyLevel,
    segments: item.segments,
  }));
}

async function add() {
  if (!name.value.trim()) return message.warning("请输入科目名称");
  try {
    await createSubject({ name: name.value.trim() });
    name.value = "";
    await load();
  } catch (err) {
    message.error(err?.response?.data?.error || "创建失败");
  }
}

function openEdit(record) {
  editingId.value = record.id;
  editForm.value = {
    name: record.name,
    targetHours: toHours(record.targetDurationMinutes),
    difficultyLevel: record.estimatedDifficultyLevel || 1,
  };
  modalVisible.value = true;
}

async function saveEdit() {
  const id = editingId.value;
  if (!editForm.value.name.trim()) return message.warning("科目名称不能为空");

  const targetMinutes = Math.round((editForm.value.targetHours || 0) * 60);

  try {
    await Promise.all([
      updateSubject(id, { name: editForm.value.name.trim() }),
      updateSubjectTarget(id, targetMinutes),
      updateSubjectDifficulty(id, editForm.value.difficultyLevel),
    ]);
    modalVisible.value = false;
    await load();
    message.success("保存成功");
  } catch (err) {
    message.error(err?.response?.data?.error || "保存失败");
  }
}

async function remove(id) {
  try {
    await deleteSubject(id);
    await load();
  } catch (err) {
    message.error(err?.response?.data?.error || "删除失败");
  }
}

onMounted(load);
</script>

<style scoped>
.seg-progress-bar {
  position: relative;
  width: 100%;
  height: 4px;
  background: #f0f0f0;
  border-radius: 3px;
  overflow: visible;
}

.seg-progress-item {
  position: absolute;
  top: 0;
  height: 100%;
  border-radius: 2px;
  cursor: pointer;
  transition: filter 0.12s, transform 0.12s;
  transform-origin: center center;
}

.seg-progress-item:hover {
  filter: brightness(0.8);
  transform: scaleY(1.5);
}
</style>
