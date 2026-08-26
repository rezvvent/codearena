import {
  User,
  UserProfile,
  ProblemListItem,
  ProblemDetail,
  ProblemAdminDetail,
  SubmissionListItem,
  SubmissionDetail,
  SolutionDraft,
  AdminDraft,
  UserDashboard,
  AdminDashboardStats,
  TestCaseAdmin,
  TestCaseCreate,
} from "@/types";

const API_BASE = "/api";

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const defaultHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const config: RequestInit = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
    credentials: "include", // Ensures HttpOnly cookies are passed
  };

  const res = await fetch(`${API_BASE}${endpoint}`, config);

  if (res.status === 401 && endpoint !== "/auth/login" && endpoint !== "/auth/register" && endpoint !== "/auth/refresh") {
    // Attempt token refresh once
    try {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (refreshRes.ok) {
        // Retry original request
        const retryRes = await fetch(`${API_BASE}${endpoint}`, config);
        if (!retryRes.ok) {
          const errorData = await retryRes.json().catch(() => ({}));
          throw new Error(errorData.detail || "Request failed after refresh");
        }
        if (retryRes.status === 204) return {} as T;
        return (await retryRes.json()) as T;
      }
    } catch {
      // Refresh failed
    }
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message = errorData.detail || `Request failed with status ${res.status}`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }

  if (res.status === 204) {
    return {} as T;
  }

  return (await res.json()) as T;
}

export const api = {
  // Auth
  auth: {
    login: (body: { username_or_email: string; password: string }) =>
      request<{ access_token: string; user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    register: (body: { username: string; email: string; password: string }) =>
      request<{ access_token: string; user: User }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () =>
      request<{ message: string }>("/auth/logout", {
        method: "POST",
      }),
    me: () => request<User>("/auth/me"),
  },

  // Problems
  problems: {
    create: (body: any) =>
      request<ProblemAdminDetail>("/problems", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    list: (params?: {
      search?: string;
      min_difficulty?: number;
      max_difficulty?: number;
      sort_by?: string;
      sort_order?: string;
    }) => {
      const query = new URLSearchParams();
      if (params?.search) query.append("search", params.search);
      if (params?.min_difficulty) query.append("min_difficulty", params.min_difficulty.toString());
      if (params?.max_difficulty) query.append("max_difficulty", params.max_difficulty.toString());
      if (params?.sort_by) query.append("sort_by", params.sort_by);
      if (params?.sort_order) query.append("sort_order", params.sort_order);
      const q = query.toString();
      return request<ProblemListItem[]>(`/problems${q ? `?${q}` : ""}`);
    },
    get: (idOrCode: string) => request<ProblemDetail>(`/problems/${idOrCode}`),
    getDraft: (idOrCode: string) => request<SolutionDraft | null>(`/problems/${idOrCode}/draft`),
    saveDraft: (idOrCode: string, body: { language: string; source_code: string }) =>
      request<SolutionDraft>(`/problems/${idOrCode}/draft`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    submit: (idOrCode: string, body: { language: string; source_code: string }) =>
      request<SubmissionDetail>(`/problems/${idOrCode}/submit`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },

  // Submissions
  submissions: {
    list: (params?: { username?: string; problem_code?: string; verdict?: string; page?: number; limit?: number }) => {
      const query = new URLSearchParams();
      if (params?.username) query.append("username", params.username);
      if (params?.problem_code) query.append("problem_code", params.problem_code);
      if (params?.verdict) query.append("verdict", params.verdict);
      if (params?.page) query.append("page", params.page.toString());
      if (params?.limit) query.append("limit", params.limit.toString());
      const q = query.toString();
      return request<SubmissionListItem[]>(`/submissions${q ? `?${q}` : ""}`);
    },
    get: (id: string) => request<SubmissionDetail>(`/submissions/${id}`),
  },

  // Users & Dashboard
  users: {
    getProfile: (username: string) => request<UserProfile>(`/users/${username}`),
  },
  dashboard: {
    get: () => request<UserDashboard>("/dashboard"),
  },

  // Admin
  admin: {
    getStats: () => request<AdminDashboardStats>("/admin/stats"),
    listProblems: () => request<ProblemAdminDetail[]>("/admin/problems"),
    getProblem: (id: string) => request<ProblemAdminDetail>(`/admin/problems/${id}`),
    createProblem: (body: any) =>
      request<ProblemAdminDetail>("/admin/problems", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateProblem: (id: string, body: any) =>
      request<ProblemAdminDetail>(`/admin/problems/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    deleteProblem: (id: string) =>
      request<void>(`/admin/problems/${id}`, {
        method: "DELETE",
      }),
    addTestCase: (problemId: string, body: TestCaseCreate) =>
      request<TestCaseAdmin>(`/admin/problems/${problemId}/tests`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateTestCase: (testId: string, body: Partial<TestCaseCreate>) =>
      request<TestCaseAdmin>(`/admin/tests/${testId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    deleteTestCase: (testId: string) =>
      request<void>(`/admin/tests/${testId}`, {
        method: "DELETE",
      }),
    bulkImportTests: (problemId: string, tests: TestCaseCreate[]) =>
      request<TestCaseAdmin[]>(`/admin/problems/${problemId}/tests/bulk`, {
        method: "POST",
        body: JSON.stringify({ tests }),
      }),
    getDraft: (problemId?: string) =>
      request<AdminDraft | null>(`/admin/drafts${problemId ? `?problem_id=${problemId}` : ""}`),
    saveDraft: (body: { draft_data: any; problem_id?: string }) =>
      request<AdminDraft>("/admin/drafts", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    rerunSubmission: (id: string) =>
      request<SubmissionDetail>(`/admin/submissions/${id}/rerun`, {
        method: "POST",
      }),
    listUsers: () => request<User[]>("/admin/users"),
  },
};
