import os
import shutil
import tempfile
import pytest
from src.sandbox import run_in_sandbox
from src.compilers import prepare_and_compile
from src.checker import check_output


@pytest.fixture
def temp_work_dir():
    d = tempfile.mkdtemp(prefix="judge_test_")
    yield d
    if os.path.exists(d):
        shutil.rmtree(d, ignore_errors=True)


def test_python_accepted_flow(temp_work_dir):
    code = "w = int(input())\nprint('YES' if w > 2 and w % 2 == 0 else 'NO')"
    ok, err, cmd = prepare_and_compile("python3", code, temp_work_dir)
    assert ok is True

    # Test case 1: 8 -> YES
    res = run_in_sandbox(cmd, temp_work_dir, "8\n", 1000, 256)
    assert res.verdict == "ACCEPTED"
    is_match, _ = check_output(res.stdout, "YES\n")
    assert is_match is True

    # Test case 2: 3 -> NO
    res2 = run_in_sandbox(cmd, temp_work_dir, "3\n", 1000, 256)
    assert res2.verdict == "ACCEPTED"
    is_match2, _ = check_output(res2.stdout, "NO\n")
    assert is_match2 is True


def test_python_time_limit_exceeded(temp_work_dir):
    code = "import time\nwhile True:\n    pass"
    ok, err, cmd = prepare_and_compile("python3", code, temp_work_dir)
    assert ok is True

    res = run_in_sandbox(cmd, temp_work_dir, "1\n", time_limit_ms=300, memory_limit_mb=256)
    assert res.verdict == "TIME_LIMIT_EXCEEDED"


def test_python_runtime_error(temp_work_dir):
    code = "x = 1 / 0"
    ok, err, cmd = prepare_and_compile("python3", code, temp_work_dir)
    assert ok is True

    res = run_in_sandbox(cmd, temp_work_dir, "1\n", time_limit_ms=1000, memory_limit_mb=256)
    assert res.verdict == "RUNTIME_ERROR"
    assert res.exit_code != 0


def test_cpp_compilation_error(temp_work_dir):
    code = "#include <iostream>\nint main() { syntax error }"
    ok, err, cmd = prepare_and_compile("cpp20", code, temp_work_dir)
    # If g++ is installed, ok will be False with compiler message
    assert ok is False
    assert len(err) > 0
