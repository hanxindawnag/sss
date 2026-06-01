<template>
  <div class="space-y-6">
    <!-- 新增任务 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">新增任务</h2>
      <div class="flex flex-wrap items-end gap-3">
        <div>
          <label class="block text-xs text-gray-500 mb-1">任务名称</label>
          <input v-model="form.title" placeholder="任务名称"
            class="w-44 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-xs text-gray-500 mb-1">任务描述</label>
          <input v-model="form.description" placeholder="任务描述"
            class="w-52 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-xs text-gray-500 mb-1">科目</label>
          <select v-model="form.subjectId"
            class="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
            <option :value="null">选择科目</option>
            <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-gray-500 mb-1">截止日期</label>
          <input type="date" v-model="form.dueDate"
            class="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <button @click="onCreate"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">
          创建
        </button>
      </div>
    </div>

    <!-- 任务列表 -->
    <div class="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div class="px-6 py-4 border-b border-gray-100">
        <h2 class="text-lg font-semibold text-gray-900">任务列表</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50/50">
              <th class="text-left px-6 py-3 font-medium text-gray-500">任务名称</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">科目</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500">截止日期</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-32">状态</th>
              <th class="text-left px-6 py-3 font-medium text-gray-500 w-40">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in tasks" :key="record.id" class="border-b border-gray-50 hover:bg-gray-50/50 transition">
              <td class="px-6 py-4 text-gray-900 font-medium">{{ record.title }}</td>
              <td class="px-6 py-4 text-gray-600">{{ record.subjectName || '-' }}</td>
              <td class="px-6 py-4 text-gray-600">{{ record.dueDate || '-' }}</td>
              <td class="px-6 py-4">
                <select :value="record.status" @change="(e) => changeStatus(record.id, e.target.value)"
                  :class="[
                    'px-2 py-1 text-xs font-medium rounded-full border-0 outline-none cursor-pointer',
                    record.status === 'done' ? 'bg-green-100 text-green-700' :
                    record.status === 'doing' ? 'bg-blue-100 text-blue-700' :
                    'bg-gray-100 text-gray-600'
                  ]">
                  <option value="todo">待办</option>
                  <option value="doing">进行中</option>
                  <option value="done">已完成</option>
                </select>
              </td>
              <td class="px-6 py-4">
                <div class="flex gap-2">
                  <button @click="startEdit(record)"
                    class="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition">编辑</button>
                  <button @click="removeTask(record.id)"
                    class="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <UiModal v-model:open="editing" title="编辑任务" @ok="saveEdit" @cancel="cancelEdit">
      <div class="space-y-4 mt-2">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">任务名称</label>
          <input v-model="editForm.title"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">任务描述</label>
          <input v-model="editForm.description"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">科目</label>
          <select v-model="editForm.subjectId"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
            <option :value="null">选择科目</option>
            <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">截止日期</label>
          <input type="date" v-model="editForm.dueDate"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        </div>
      </div>
    </UiModal>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { message } from "../utils/toast";
import UiModal from "../components/ui/UiModal.vue";
import { createTask, deleteTask, fetchSubjects, fetchTasks, updateTask, updateTaskStatus } from "../api/client";

const tasks = ref([]);
const subjects = ref([]);
const form = ref({ title: "", description: "", subjectId: null, dueDate: "" });

const editing = ref(false);
const editId = ref(null);
const editForm = ref({ title: "", description: "", subjectId: null, dueDate: "" });

async function load() {
  const [taskRes, subjectRes] = await Promise.all([fetchTasks(), fetchSubjects()]);
  tasks.value = taskRes.data.items || [];
  subjects.value = subjectRes.data.items || [];
}

async function onCreate() {
  if (!form.value.title.trim()) return message.warning("请输入任务名称");
  await createTask({
    title: form.value.title,
    description: form.value.description,
    subjectId: form.value.subjectId,
    dueDate: form.value.dueDate || null,
  });
  form.value = { title: "", description: "", subjectId: null, dueDate: "" };
  await load();
}

function startEdit(record) {
  editId.value = record.id;
  editForm.value = {
    title: record.title,
    description: record.description,
    subjectId: record.subjectId,
    dueDate: record.dueDate || "",
  };
  editing.value = true;
}

function cancelEdit() {
  editing.value = false;
}

async function saveEdit() {
  await updateTask(editId.value, {
    title: editForm.value.title,
    description: editForm.value.description,
    subjectId: editForm.value.subjectId,
    dueDate: editForm.value.dueDate || null,
  });
  editing.value = false;
  await load();
}

async function changeStatus(id, status) {
  await updateTaskStatus(id, status);
  await load();
}

async function removeTask(id) {
  await deleteTask(id);
  await load();
}

onMounted(load);
</script>
