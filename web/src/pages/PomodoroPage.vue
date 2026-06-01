<template>
  <div class="space-y-6">
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">番茄钟计时器</h2>
      <div class="flex flex-wrap items-center gap-3">
        <select v-model="state.form.subjectId"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
          <option :value="null" disabled>选择科目</option>
          <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <select v-model="state.form.taskId"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
          <option :value="null">选择任务（可选）</option>
          <option v-for="t in activeTasks" :key="t.id" :value="t.id">{{ t.title }}</option>
        </select>
        <input type="number" v-model.number="state.workMinutes" min="1" max="120"
          class="w-20 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <input type="text" v-model="state.form.taskContent" placeholder="任务内容"
          class="w-52 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <div class="flex rounded-lg border border-gray-200 overflow-hidden">
          <button @click="state.form.isWeighted = true"
            :class="['px-3 py-1.5 text-sm font-medium transition', state.form.isWeighted ? 'bg-indigo-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50']">
            加权
          </button>
          <button @click="state.form.isWeighted = false"
            :class="['px-3 py-1.5 text-sm font-medium transition', !state.form.isWeighted ? 'bg-indigo-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50']">
            不加权
          </button>
        </div>
        <button @click="start" :disabled="state.running"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg shadow-indigo-500/25">
          开始
        </button>
        <button @click="pause" :disabled="!state.running"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition">
          暂停
        </button>
        <button @click="resume" :disabled="!state.paused"
          class="px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed transition">
          继续
        </button>
        <button @click="abandon" :disabled="!state.running && !state.paused"
          class="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed transition">
          放弃
        </button>
      </div>

      <div class="mt-6 text-center">
        <span :class="[
          'inline-block px-3 py-1 rounded-full text-xs font-medium',
          state.phase === 'work' ? 'bg-blue-100 text-blue-700' :
          state.phase === 'rest' ? 'bg-green-100 text-green-700' :
          'bg-gray-100 text-gray-500'
        ]">{{ phaseLabel }}</span>
        <div class="mt-3 text-6xl font-mono font-light tracking-widest text-gray-900">{{ display }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { message } from "../utils/toast";
import { createSession, fetchSubjects, fetchTasks } from "../api/client";
import { state, clearTimer, resetState } from "../store/pomodoro";

const subjects = ref([]);
const tasks = ref([]);

const activeTasks = computed(() => tasks.value.filter((t) => t.status === "todo" || t.status === "doing"));
const phaseLabel = computed(() => (state.phase === "work" ? "学习中" : state.phase === "rest" ? "休息中" : "待开始"));
const display = computed(() => `${String(Math.floor(state.secondsLeft / 60)).padStart(2, "0")}:${String(state.secondsLeft % 60).padStart(2, "0")}`);

function restoreTimer() {
  if (state.running && !state.paused && state.secondsLeft > 0) {
    if (state.startAt) {
      const elapsed = Math.floor((Date.now() - new Date(state.startAt).getTime()) / 1000);
      const actualSecondsLeft = Math.max(0, state.secondsLeft - elapsed);
      state.secondsLeft = actualSecondsLeft;
    }
    if (state.secondsLeft > 0) {
      state.timer = setInterval(tick, 1000);
    } else {
      finishWork();
    }
  }
}

async function finishWork() {
  await createSession({
    subjectId: state.form.subjectId,
    taskId: state.form.taskId,
    taskContent: state.form.taskContent,
    startTime: new Date(state.startAt).toISOString(),
    endTime: new Date().toISOString(),
    source: "pomodoro",
    isWeighted: state.form.isWeighted,
  });
  message.success("番茄钟完成，已写入学习记录");
  resetState();
}

function tick() {
  state.secondsLeft -= 1;
  if (state.secondsLeft <= 0) {
    clearTimer();
    state.running = false;
    state.paused = false;
    state.phase = "idle";
    finishWork();
  }
}

function start() {
  if (!state.form.subjectId) return message.warning("请先选择科目");
  state.secondsLeft = state.workMinutes * 60;
  state.running = true;
  state.paused = false;
  state.phase = "work";
  state.startAt = new Date();
  clearTimer();
  state.timer = setInterval(tick, 1000);
}

function pause() {
  if (!state.running) return;
  clearTimer();
  state.running = false;
  state.paused = true;
}

function resume() {
  if (!state.paused) return;
  state.running = true;
  state.paused = false;
  state.startAt = new Date(Date.now() - (state.workMinutes * 60 - state.secondsLeft) * 1000);
  state.timer = setInterval(tick, 1000);
}

function abandon() {
  clearTimer();
  resetState();
}

onMounted(async () => {
  const [subjectRes, taskRes] = await Promise.all([fetchSubjects(), fetchTasks()]);
  subjects.value = subjectRes.data.items || [];
  tasks.value = taskRes.data.items || [];
  restoreTimer();
});

onBeforeUnmount(() => {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
});
</script>
