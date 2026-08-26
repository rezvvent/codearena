export type UserRole = "USER" | "ADMIN";

export type SubmissionLanguage = "cpp17" | "cpp20" | "python3" | "javascript";

export type SubmissionStatus = "QUEUED" | "COMPILING" | "RUNNING" | "FINISHED";

export type SubmissionVerdict =
  | "ACCEPTED"
  | "WRONG_ANSWER"
  | "TIME_LIMIT_EXCEEDED"
  | "MEMORY_LIMIT_EXCEEDED"
  | "RUNTIME_ERROR"
  | "COMPILATION_ERROR"
  | "INTERNAL_ERROR";

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface TestCaseSample {
  id: string;
  input_data: string;
  expected_output: string;
  order_index: number;
}

export interface TestCaseAdmin {
  id: string;
  problem_id: string;
  input_data: string;
  expected_output: string;
  is_sample: boolean;
  order_index: number;
  created_at: string;
}

export interface TestCaseCreate {
  input_data: string;
  expected_output: string;
  is_sample?: boolean;
  order_index?: number;
}

export interface ProblemListItem {
  id: string;
  code: string;
  title: string;
  difficulty: number;
  solved_count: number;
  submission_count: number;
  is_published: boolean;
  user_status?: "SOLVED" | "ATTEMPTED" | null;
}

export interface ProblemDetail {
  id: string;
  code: string;
  title: string;
  statement_md: string;
  input_md: string;
  output_md: string;
  notes_md?: string | null;
  difficulty: number;
  time_limit_ms: number;
  memory_limit_mb: number;
  is_published: boolean;
  solved_count: number;
  submission_count: number;
  samples: TestCaseSample[];
  user_status?: "SOLVED" | "ATTEMPTED" | null;
  created_at: string;
  updated_at: string;
}

export interface ProblemAdminDetail extends ProblemDetail {
  test_cases: TestCaseAdmin[];
}

export interface SubmissionListItem {
  id: string;
  numeric_id: number;
  user_id: string;
  username: string;
  problem_id: string;
  problem_code: string;
  problem_title: string;
  language: SubmissionLanguage;
  status: SubmissionStatus;
  verdict?: SubmissionVerdict | null;
  execution_time_ms?: number | null;
  peak_memory_kb?: number | null;
  passed_tests: number;
  total_tests: number;
  created_at: string;
}

export interface SubmissionTestResult {
  id: string;
  test_number: number;
  verdict: SubmissionVerdict;
  execution_time_ms?: number | null;
  memory_kb?: number | null;
  stdout_excerpt?: string | null;
  stderr_excerpt?: string | null;
  checker_message?: string | null;
}

export interface SubmissionDetail extends SubmissionListItem {
  source_code: string;
  compiler_output?: string | null;
  error_message?: string | null;
  test_results: SubmissionTestResult[];
}

export interface SolutionDraft {
  problem_id: string;
  language: string;
  source_code: string;
  updated_at: string;
}

export interface AdminDraft {
  id: string;
  problem_id?: string | null;
  draft_data: any;
  updated_at: string;
}

export interface SolvedProblemInfo {
  problem_id: string;
  code: string;
  title: string;
  difficulty: number;
  solved_at: string;
}

export interface UserProfile {
  username: string;
  role: UserRole;
  created_at: string;
  solved_count: number;
  submissions_count: number;
  success_rate: number;
  solved_problems: SolvedProblemInfo[];
}

export interface UserDashboard {
  user: User;
  solved_count: number;
  submissions_count: number;
  success_rate: number;
  recent_submissions: SubmissionListItem[];
  recommended_problems: ProblemListItem[];
}

export interface AdminDashboardStats {
  total_users: number;
  total_problems: number;
  total_submissions: number;
  accepted_submissions: number;
  recent_submissions: SubmissionListItem[];
  recent_problems: ProblemAdminDetail[];
}
