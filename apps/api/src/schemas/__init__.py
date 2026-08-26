from typing import Optional, List, Any, Dict
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, field_validator
from src.models import (
    UserRole,
    SubmissionLanguage,
    SubmissionStatus,
    SubmissionVerdict,
)


# ==========================================
# Auth & User Schemas
# ==========================================

class UserRegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    username_or_email: str
    password: str


class UserResponse(BaseModel):
    id: UUID
    username: str
    email: str
    role: UserRole
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class SolvedProblemInfo(BaseModel):
    problem_id: UUID
    code: str
    title: str
    difficulty: int
    solved_at: datetime


class UserProfileResponse(BaseModel):
    username: str
    role: UserRole
    created_at: datetime
    solved_count: int
    submissions_count: int
    success_rate: float  # Percentage 0.0 - 100.0
    solved_problems: List[SolvedProblemInfo]


# ==========================================
# Test Case Schemas
# ==========================================

class TestCaseCreate(BaseModel):
    input_data: str
    expected_output: str
    is_sample: bool = False
    order_index: int = 0


class TestCaseUpdate(BaseModel):
    input_data: Optional[str] = None
    expected_output: Optional[str] = None
    is_sample: Optional[bool] = None
    order_index: Optional[int] = None


class TestCaseSample(BaseModel):
    id: UUID
    input_data: str
    expected_output: str
    order_index: int

    model_config = {"from_attributes": True}


class TestCaseAdmin(BaseModel):
    id: UUID
    problem_id: UUID
    input_data: str
    expected_output: str
    is_sample: bool
    order_index: int
    created_at: datetime

    model_config = {"from_attributes": True}


class TestCaseBulkImport(BaseModel):
    tests: List[TestCaseCreate]


# ==========================================
# Problem Schemas
# ==========================================

class ProblemBase(BaseModel):
    code: str = Field(..., min_length=1, max_length=32)
    title: str = Field(..., min_length=1, max_length=255)
    statement_md: str
    input_md: str
    output_md: str
    notes_md: Optional[str] = None
    difficulty: int = Field(default=800, ge=100, le=4000)
    time_limit_ms: int = Field(default=1000, ge=100, le=10000)
    memory_limit_mb: int = Field(default=256, ge=16, le=1024)
    is_published: bool = True


class ProblemCreate(ProblemBase):
    test_cases: Optional[List[TestCaseCreate]] = None


class ProblemUpdate(BaseModel):
    code: Optional[str] = Field(None, min_length=1, max_length=32)
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    statement_md: Optional[str] = None
    input_md: Optional[str] = None
    output_md: Optional[str] = None
    notes_md: Optional[str] = None
    difficulty: Optional[int] = Field(None, ge=100, le=4000)
    time_limit_ms: Optional[int] = Field(None, ge=100, le=10000)
    memory_limit_mb: Optional[int] = Field(None, ge=16, le=1024)
    is_published: Optional[bool] = None


class ProblemListItem(BaseModel):
    id: UUID
    code: str
    title: str
    difficulty: int
    solved_count: int
    submission_count: int
    is_published: bool
    user_status: Optional[str] = None  # "SOLVED", "ATTEMPTED", None

    model_config = {"from_attributes": True}


class ProblemDetail(ProblemBase):
    id: UUID
    solved_count: int
    submission_count: int
    samples: List[TestCaseSample] = []
    user_status: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProblemAdminDetail(ProblemBase):
    id: UUID
    solved_count: int
    submission_count: int
    test_cases: List[TestCaseAdmin] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ==========================================
# Submission Schemas
# ==========================================

class SubmissionCreate(BaseModel):
    language: SubmissionLanguage
    source_code: str = Field(..., min_length=1)


class SubmissionListItem(BaseModel):
    id: UUID
    numeric_id: int
    user_id: UUID
    username: str
    problem_id: UUID
    problem_code: str
    problem_title: str
    language: SubmissionLanguage
    status: SubmissionStatus
    verdict: Optional[SubmissionVerdict] = None
    execution_time_ms: Optional[float] = None
    peak_memory_kb: Optional[float] = None
    passed_tests: int = 0
    total_tests: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class SubmissionTestResultResponse(BaseModel):
    id: UUID
    test_number: int
    verdict: SubmissionVerdict
    execution_time_ms: Optional[float] = None
    memory_kb: Optional[float] = None
    stdout_excerpt: Optional[str] = None
    stderr_excerpt: Optional[str] = None
    checker_message: Optional[str] = None

    model_config = {"from_attributes": True}


class SubmissionDetail(SubmissionListItem):
    source_code: str
    compiler_output: Optional[str] = None
    error_message: Optional[str] = None
    test_results: List[SubmissionTestResultResponse] = []

    model_config = {"from_attributes": True}


# ==========================================
# Draft Schemas
# ==========================================

class SolutionDraftRequest(BaseModel):
    language: str
    source_code: str


class SolutionDraftResponse(BaseModel):
    problem_id: UUID
    language: str
    source_code: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class AdminDraftRequest(BaseModel):
    problem_id: Optional[UUID] = None
    draft_data: Dict[str, Any]


class AdminDraftResponse(BaseModel):
    id: UUID
    problem_id: Optional[UUID] = None
    draft_data: Dict[str, Any]
    updated_at: datetime

    model_config = {"from_attributes": True}


# ==========================================
# Dashboard & Admin Stats Schemas
# ==========================================

class UserDashboardResponse(BaseModel):
    user: UserResponse
    solved_count: int
    submissions_count: int
    success_rate: float
    recent_submissions: List[SubmissionListItem]
    recommended_problems: List[ProblemListItem]


class AdminDashboardStats(BaseModel):
    total_users: int
    total_problems: int
    total_submissions: int
    accepted_submissions: int
    recent_submissions: List[SubmissionListItem]
    recent_problems: List[ProblemAdminDetail]
