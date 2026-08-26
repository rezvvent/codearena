import os
import sys
import time
import signal
import subprocess
import shutil
import tempfile
import resource
from dataclasses import dataclass
from typing import Optional, List, Dict, Tuple
from src.config import settings


@dataclass
class ExecutionResult:
    verdict: str  # ACCEPTED, WRONG_ANSWER, TIME_LIMIT_EXCEEDED, MEMORY_LIMIT_EXCEEDED, RUNTIME_ERROR, COMPILATION_ERROR, INTERNAL_ERROR
    execution_time_ms: float
    peak_memory_kb: float
    stdout: str
    stderr: str
    exit_code: int
    checker_message: Optional[str] = None


def _set_resource_limits(time_limit_s: float, memory_limit_bytes: int):
    """Set process limits in the preexec child process before execution."""
    # Set new process session group so child processes can be killed together
    os.setsid()

    # 1. CPU Time Limit (soft limit = ceil(time_limit_s) + 1, hard limit = ceil(time_limit_s) + 2)
    cpu_limit_sec = int(time_limit_s) + 2
    try:
        resource.setrlimit(resource.RLIMIT_CPU, (cpu_limit_sec, cpu_limit_sec + 1))
    except (ValueError, OSError):
        pass

    # 2. Virtual Memory Limit (RLIMIT_AS or RLIMIT_DATA)
    try:
        # Give some headroom for runtime overhead
        as_limit = memory_limit_bytes + 64 * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (as_limit, as_limit))
    except (ValueError, OSError):
        pass

    # 3. Output File Size Limit (10 MB)
    try:
        resource.setrlimit(resource.RLIMIT_FSIZE, (settings.MAX_OUTPUT_BYTES, settings.MAX_OUTPUT_BYTES))
    except (ValueError, OSError):
        pass

    # 4. Process Count Limit to avoid fork bombs (64 processes max)
    try:
        if hasattr(resource, "RLIMIT_NPROC"):
            resource.setrlimit(resource.RLIMIT_NPROC, (64, 64))
    except (ValueError, OSError):
        pass

    # 5. Open file descriptors limit (64 max)
    try:
        resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
    except (ValueError, OSError):
        pass


def run_in_sandbox(
    command: List[str],
    work_dir: str,
    stdin_data: str,
    time_limit_ms: int,
    memory_limit_mb: int,
) -> ExecutionResult:
    """Execute a compiled binary or script inside a resource-constrained sandbox."""
    time_limit_s = time_limit_ms / 1000.0
    memory_limit_bytes = memory_limit_mb * 1024 * 1024
    wall_timeout_s = max(time_limit_s * 2.0, time_limit_s + 1.5)

    # Prepare environment with clean minimal PATH
    clean_env = {
        "PATH": "/usr/local/bin:/usr/bin:/bin",
        "LANG": "en_US.UTF-8",
        "LC_ALL": "en_US.UTF-8",
        "HOME": work_dir,
        "TMPDIR": work_dir,
        "NODE_ENV": "production",
        "PYTHONUNBUFFERED": "1",
    }

    start_wall_time = time.perf_counter()
    process = None
    stdout_data = ""
    stderr_data = ""
    exit_code = 0
    verdict = "ACCEPTED"
    peak_memory_kb = 0.0

    try:
        process = subprocess.Popen(
            command,
            cwd=work_dir,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=clean_env,
            preexec_fn=lambda: _set_resource_limits(time_limit_s, memory_limit_bytes),
            text=True,
            bufsize=1,
        )

        stdout_data, stderr_data = process.communicate(
            input=stdin_data,
            timeout=wall_timeout_s,
        )
        exit_code = process.returncode

    except subprocess.TimeoutExpired:
        if process:
            try:
                os.killpg(os.getpgid(process.pid), signal.SIGKILL)
            except Exception:
                pass
            try:
                process.kill()
            except Exception:
                pass
        return ExecutionResult(
            verdict="TIME_LIMIT_EXCEEDED",
            execution_time_ms=float(time_limit_ms),
            peak_memory_kb=0.0,
            stdout="",
            stderr="Time Limit Exceeded (Wall clock timeout)",
            exit_code=-signal.SIGKILL,
            checker_message="Time Limit Exceeded",
        )
    except Exception as exc:
        return ExecutionResult(
            verdict="INTERNAL_ERROR",
            execution_time_ms=0.0,
            peak_memory_kb=0.0,
            stdout="",
            stderr=f"Sandbox execution error: {str(exc)}",
            exit_code=-1,
            checker_message=f"Internal sandbox failure: {str(exc)}",
        )

    end_wall_time = time.perf_counter()
    wall_duration_ms = (end_wall_time - start_wall_time) * 1000.0

    # Truncate output if oversized
    if len(stdout_data) > settings.MAX_OUTPUT_BYTES:
        stdout_data = stdout_data[: settings.MAX_OUTPUT_BYTES] + "\n[Output Truncated: Exceeded Maximum Limit]"
    if len(stderr_data) > 65536:
        stderr_data = stderr_data[:65536] + "\n[Stderr Truncated]"

    # Determine CPU time and memory usage via rusage
    try:
        usage = resource.getrusage(resource.RUSAGE_CHILDREN)
        cpu_time_ms = (usage.ru_utime + usage.ru_stime) * 1000.0
        # On Linux, ru_maxrss is in kilobytes; on macOS, it's in bytes
        rss = usage.ru_maxrss
        if sys.platform == "darwin":
            rss = rss / 1024.0
        peak_memory_kb = max(0.0, float(rss))
    except Exception:
        cpu_time_ms = wall_duration_ms
        peak_memory_kb = 0.0

    # Measure actual time as wall_duration or CPU duration (whichever is more accurate and bounded)
    measured_time_ms = min(wall_duration_ms, max(cpu_time_ms, wall_duration_ms * 0.9))

    # Check for TLE
    if measured_time_ms > time_limit_ms:
        return ExecutionResult(
            verdict="TIME_LIMIT_EXCEEDED",
            execution_time_ms=float(time_limit_ms),
            peak_memory_kb=peak_memory_kb,
            stdout=stdout_data,
            stderr=stderr_data,
            exit_code=exit_code,
            checker_message="Time Limit Exceeded",
        )

    # Check for MLE
    if peak_memory_kb > (memory_limit_mb * 1024):
        return ExecutionResult(
            verdict="MEMORY_LIMIT_EXCEEDED",
            execution_time_ms=measured_time_ms,
            peak_memory_kb=peak_memory_kb,
            stdout=stdout_data,
            stderr=stderr_data,
            exit_code=exit_code,
            checker_message="Memory Limit Exceeded",
        )

    # Check exit codes & signals
    if exit_code != 0:
        # Negative exit code indicates process was terminated by signal
        sig = abs(exit_code)
        if sig == signal.SIGXCPU or exit_code == 124 or exit_code == 137:
            verdict = "TIME_LIMIT_EXCEEDED"
        elif sig == signal.SIGSEGV or "std::bad_alloc" in stderr_data or "MemoryError" in stderr_data:
            if peak_memory_kb >= (memory_limit_mb * 1024 * 0.85):
                verdict = "MEMORY_LIMIT_EXCEEDED"
            else:
                verdict = "RUNTIME_ERROR"
        else:
            verdict = "RUNTIME_ERROR"

        return ExecutionResult(
            verdict=verdict,
            execution_time_ms=measured_time_ms,
            peak_memory_kb=peak_memory_kb,
            stdout=stdout_data,
            stderr=stderr_data,
            exit_code=exit_code,
            checker_message=f"Runtime error (exit code {exit_code})",
        )

    return ExecutionResult(
        verdict="ACCEPTED",
        execution_time_ms=round(measured_time_ms, 2),
        peak_memory_kb=round(peak_memory_kb, 2),
        stdout=stdout_data,
        stderr=stderr_data,
        exit_code=0,
        checker_message=None,
    )
