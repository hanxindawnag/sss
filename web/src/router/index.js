import { createRouter, createWebHistory } from "vue-router";
import DashboardPage from "../pages/DashboardPage.vue";
import TasksPage from "../pages/TasksPage.vue";
import SubjectsPage from "../pages/SubjectsPage.vue";
import SessionsPage from "../pages/SessionsPage.vue";
import PomodoroPage from "../pages/PomodoroPage.vue";
import ReportsPage from "../pages/ReportsPage.vue";
import AIPage from "../pages/AIPage.vue";

const routes = [
  { path: "/", redirect: "/dashboard" },
  { path: "/dashboard", component: DashboardPage },
  { path: "/subjects", component: SubjectsPage },
  { path: "/tasks", component: TasksPage },
  { path: "/sessions", component: SessionsPage },
  { path: "/pomodoro", component: PomodoroPage },
  { path: "/reports", component: ReportsPage },
  { path: "/ai", component: AIPage },
];

export default createRouter({
  history: createWebHistory(),
  routes,
});
