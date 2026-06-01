import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 10000,
});

export const fetchSubjects = () => api.get("/subjects");
export const createSubject = (payload) => api.post("/subjects", payload);
export const updateSubject = (id, payload) => api.put(`/subjects/${id}`, payload);
export const updateSubjectTarget = (id, targetDurationMinutes) => api.put(`/subjects/${id}/target`, { targetDurationMinutes });
export const updateSubjectDifficulty = (id, estimatedDifficultyLevel) => api.put(`/subjects/${id}/difficulty`, { estimatedDifficultyLevel });
export const deleteSubject = (id) => api.delete(`/subjects/${id}`);
export const fetchProgressSegments = () => api.get("/subjects/progress-segments");

export const fetchTasks = (params) => api.get("/tasks", { params });
export const createTask = (payload) => api.post("/tasks", payload);
export const updateTask = (id, payload) => api.put(`/tasks/${id}`, payload);
export const updateTaskStatus = (id, status) => api.patch(`/tasks/${id}/status`, { status });
export const deleteTask = (id) => api.delete(`/tasks/${id}`);

export const fetchSessions = (params) => api.get("/study-sessions", { params });
export const createSession = (payload) => api.post("/study-sessions", payload);
export const deleteSession = (id) => api.delete(`/study-sessions/${id}`);

export const fetchDaily = (params) => api.get("/analytics/daily", { params });
export const fetchBySubject = (params) => api.get("/analytics/by-subject", { params });
export const fetchHeatmap = (params) => api.get("/analytics/heatmap", { params });
export const fetchSummary = (params) => api.get("/analytics/summary", { params });
export const fetchSubjectProgress = () => api.get("/analytics/subject-progress");

export const fetchWeeklyReport = (params) => api.get("/reports/weekly", { params });
export const fetchMonthlyReport = (params) => api.get("/reports/monthly", { params });
export const fetchReminders = () => api.get("/reminders");

export const fetchDailySequence = () => api.get("/analytics/daily-sequence")

export const checkPredictionCache = (fingerprint) => api.get("/predict/check", { params: { fingerprint } })
export const savePrediction = (payload) => api.post("/predict/save", payload);

export default api;
