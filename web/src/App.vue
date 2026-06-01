<template>
  <Toaster position="top-right" richColors />
  <div class="flex h-screen bg-gradient-to-br from-slate-50 to-indigo-50">
    <!-- Sidebar -->
    <aside class="w-[230px] bg-gradient-to-b from-slate-900 to-indigo-950 flex flex-col shrink-0">
      <div class="h-14 mx-3 mt-3 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
        <span class="text-white font-bold text-base tracking-wide">学习管理系统</span>
      </div>
      <nav class="flex-1 mt-4 px-2 space-y-1">
        <router-link
          v-for="item in menuItems"
          :key="item.path"
          :to="item.path"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
          :class="activeKey === item.path
            ? 'bg-white/15 text-white shadow-lg shadow-indigo-500/20'
            : 'text-slate-400 hover:text-white hover:bg-white/5'"
        >
          <span class="w-5 h-5" v-html="item.icon" />
          {{ item.label }}
        </router-link>
      </nav>
      <div class="p-4 text-xs text-slate-600">v1.0</div>
    </aside>

    <!-- Main Content -->
    <main class="flex-1 overflow-auto">
      <div class="p-6">
        <router-view />
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Toaster } from "vue-sonner";

const route = useRoute();
const router = useRouter();
const activeKey = computed(() => route.path);

const menuItems = [
  { path: "/dashboard", label: "数据看板", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>' },
  { path: "/subjects", label: "科目管理", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>' },
  { path: "/tasks", label: "任务管理", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>' },
  { path: "/sessions", label: "学习记录", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="10"/></svg>' },
  { path: "/pomodoro", label: "番茄钟", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' },
  { path: "/reports", label: "报告提醒", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' },
  { path: "/ai", label: "AI 分析", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 014 4c0 1.95-2 4-4 6-2-2-4-4.05-4-6a4 4 0 014-4z"/><path d="M12 12v10"/><path d="M8 16l4 4 4-4"/></svg>' },
];
</script>
