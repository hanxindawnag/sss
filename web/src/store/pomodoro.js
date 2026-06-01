import { reactive, watch } from "vue";

// 从 localStorage 加载状态
const loadState = () => {
  try {
    const saved = localStorage.getItem("pomodoro-state");
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.warn("Failed to load pomodoro state from localStorage", e);
  }
  return null;
};

// 保存状态到 localStorage
const saveState = (state) => {
  try {
    localStorage.setItem("pomodoro-state", JSON.stringify(state));
  } catch (e) {
    console.warn("Failed to save pomodoro state to localStorage", e);
  }
};

// 初始化状态
const initialState = {
  running: false,
  paused: false,
  secondsLeft: 0,
  phase: "idle",
  form: { subjectId: null, taskId: null, taskContent: "番茄钟专注学习", isWeighted: true },
  workMinutes: 25,
  startAt: null,
  timer: null
};

const savedState = loadState();
const state = reactive(savedState || initialState);

// 监听状态变化并保存到 localStorage
watch(
  () => ({
    running: state.running,
    paused: state.paused,
    secondsLeft: state.secondsLeft,
    phase: state.phase,
    form: { subjectId: state.form.subjectId, taskId: state.form.taskId, taskContent: state.form.taskContent, isWeighted: state.form.isWeighted },
    workMinutes: state.workMinutes,
    startAt: state.startAt
  }),
  (newState) => {
    saveState(newState);
  },
  { deep: true }
);

// 清理函数
const clearTimer = () => {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
};

// 重置状态
const resetState = () => {
  clearTimer();
  Object.assign(state, initialState);
};

export { state, clearTimer, resetState };