import pytest
from src.checker import normalize_output, check_output


def test_normalize_output_variations():
    # Windows CRLF vs Unix LF
    assert normalize_output("hello\r\nworld\r\n") == ["hello", "world"]
    assert normalize_output("hello\nworld\n") == ["hello", "world"]

    # Trailing line spaces
    assert normalize_output("hello   \nworld  ") == ["hello", "world"]

    # Trailing empty lines
    assert normalize_output("hello\nworld\n\n\n") == ["hello", "world"]
    assert normalize_output("") == []


def test_check_output_matches():
    # Exact match
    ok, _ = check_output("YES\n", "YES\n")
    assert ok is True

    # Trailing spaces & different line endings
    ok, _ = check_output("YES  \r\n", "YES\n")
    assert ok is True

    # Multi-line match
    act = "word\r\nl10n  \r\ni18n\n"
    exp = "word\nl10n\ni18n\n\n"
    ok, _ = check_output(act, exp)
    assert ok is True


def test_check_output_mismatches():
    # Value mismatch
    ok, msg = check_output("NO\n", "YES\n")
    assert ok is False
    assert "Line 1" in msg

    # Line count mismatch
    ok, msg = check_output("YES\nNO\n", "YES\n")
    assert ok is False
    assert "Line count mismatch" in msg

    # Case sensitivity
    ok, _ = check_output("yes\n", "YES\n")
    assert ok is False
