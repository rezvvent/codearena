from typing import Tuple, Optional, List


def normalize_output(text: str) -> List[str]:
    """Normalize text by normalizing line endings, trimming trailing spaces per line,
    and removing trailing empty lines."""
    if not text:
        return []
    
    # 1. Normalize line endings to \n
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    
    # 2. Split into lines and strip trailing whitespace on each line
    lines = [line.rstrip() for line in text.split("\n")]
    
    # 3. Strip trailing empty lines from the end
    while lines and lines[-1] == "":
        lines.pop()
        
    return lines


def check_output(actual: str, expected: str) -> Tuple[bool, Optional[str]]:
    """Compare program output against expected test case output.
    Returns (is_accepted, checker_message)."""
    act_lines = normalize_output(actual)
    exp_lines = normalize_output(expected)

    if act_lines == exp_lines:
        return True, "Output matches expected output"

    # Provide concise explanation of mismatch
    if len(act_lines) != len(exp_lines):
        diff_info = (
            f"Line count mismatch: expected {len(exp_lines)} line(s), found {len(act_lines)} line(s)."
        )
    else:
        diff_info = "Content mismatch."

    for i in range(max(len(act_lines), len(exp_lines))):
        exp_line = exp_lines[i] if i < len(exp_lines) else "<EOF>"
        act_line = act_lines[i] if i < len(act_lines) else "<EOF>"
        if exp_line != act_line:
            # Truncate long lines in checker message for clarity
            e_trunc = (exp_line[:40] + "...") if len(exp_line) > 40 else exp_line
            a_trunc = (act_line[:40] + "...") if len(act_line) > 40 else act_line
            return False, f"{diff_info} Line {i + 1}: expected '{e_trunc}', found '{a_trunc}'"

    return False, diff_info
