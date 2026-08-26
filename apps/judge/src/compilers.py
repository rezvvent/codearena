import os
import subprocess
from typing import Tuple, List, Optional
from src.config import settings


def prepare_and_compile(
    language: str,
    source_code: str,
    work_dir: str,
) -> Tuple[bool, str, List[str]]:
    """Prepare source files and compile if required.
    Returns (success, compiler_output, run_command)."""
    lang = language.lower()

    if lang in ("cpp17", "cpp20", "cpp"):
        source_path = os.path.join(work_dir, "solution.cpp")
        binary_path = os.path.join(work_dir, "solution")

        with open(source_path, "w", encoding="utf-8") as f:
            f.write(source_code)

        std_flag = "-std=c++20" if lang == "cpp20" else "-std=c++17"
        compile_cmd = [
            "g++",
            "-O2",
            std_flag,
            "-pipe",
            "-DONLINE_JUDGE",
            source_path,
            "-o",
            binary_path,
        ]

        try:
            result = subprocess.run(
                compile_cmd,
                cwd=work_dir,
                capture_output=True,
                text=True,
                timeout=settings.MAX_COMPILE_TIME_S,
            )
            if result.returncode != 0:
                output = (result.stderr or result.stdout or "Compilation failed").strip()
                return False, output, []
            return True, result.stderr or "", [binary_path]
        except subprocess.TimeoutExpired:
            return False, f"Compilation timed out after {settings.MAX_COMPILE_TIME_S}s", []
        except FileNotFoundError:
            return False, "g++ compiler not found in judge environment", []
        except Exception as exc:
            return False, f"Compiler execution error: {str(exc)}", []

    elif lang in ("python3", "python", "py"):
        source_path = os.path.join(work_dir, "solution.py")
        with open(source_path, "w", encoding="utf-8") as f:
            f.write(source_code)
        return True, "", ["python3", "-u", source_path]

    elif lang in ("javascript", "node", "nodejs", "js"):
        source_path = os.path.join(work_dir, "solution.js")
        with open(source_path, "w", encoding="utf-8") as f:
            f.write(source_code)
        return True, "", ["node", "--max-old-space-size=256", source_path]

    else:
        return False, f"Unsupported language: {language}", []
