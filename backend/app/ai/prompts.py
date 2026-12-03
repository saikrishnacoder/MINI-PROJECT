"""Prompt templates on disk, versioned and header-parsed.

A template is ``prompts/<task>.v<version>.txt``. It starts with ``key: value``
header lines (``task``, ``version``, ``temperature``, ``description``), then a
blank line, then a ``[system]`` block and a ``[user]`` block.
"""

import re
from dataclasses import dataclass
from pathlib import Path

PROMPTS_DIR = Path(__file__).resolve().parent / "prompts"
_TASK_NAME = re.compile(r"^[a-z][a-z0-9_]*$")
_FILE_NAME = re.compile(r"^(?P<task>[a-z][a-z0-9_]*)\.v(?P<version>\d+)\.txt$")
_PLACEHOLDER = re.compile(r"\{\{\s*(?P<name>[a-z_][a-z0-9_]*)\s*\}\}")


class PromptError(RuntimeError):
    """A prompt template is missing or malformed."""


@dataclass(frozen=True)
class PromptTemplate:
    """One version of one task prompt."""

    task: str
    version: int
    temperature: float
    description: str
    system: str
    user: str
    path: Path

    @property
    def version_label(self) -> str:
        """The label stored on ``ai_executions.prompt_version``."""
        return f"v{self.version}"

    def render(self, **values: object) -> str:
        """Fill ``{{placeholder}}`` slots in the user block."""

        def replace(match: re.Match[str]) -> str:
            name = match.group("name")
            if name not in values:
                raise PromptError(f"Prompt '{self.path.name}' needs a value for '{{{{{name}}}}}'.")
            return str(values[name])

        return _PLACEHOLDER.sub(replace, self.user)


def _parse(path: Path, task: str, version: int) -> PromptTemplate:
    header: dict[str, str] = {}
    body: list[str] = []
    in_body = False
    for line in path.read_text(encoding="utf-8").splitlines():
        if not in_body:
            if not line.strip():
                in_body = True
                continue
            if line.startswith("#"):
                continue
            if ":" not in line:
                raise PromptError(f"{path.name}: header line {line!r} is not 'key: value'.")
            key, value = line.split(":", 1)
            header[key.strip().lower()] = value.strip()
            continue
        body.append(line)

    declared_task = header.get("task", "")
    if declared_task != task:
        raise PromptError(f"{path.name}: header task is {declared_task!r}, filename says {task!r}.")
    try:
        declared_version = int(header.get("version", ""))
    except ValueError as exc:
        raise PromptError(f"{path.name}: header version must be an integer.") from exc
    if declared_version != version:
        raise PromptError(
            f"{path.name}: header version {declared_version} does not match file name."
        )

    sections: dict[str, list[str]] = {}
    current: str | None = None
    for line in body:
        stripped = line.strip()
        if stripped in ("[system]", "[user]"):
            current = stripped[1:-1]
            sections[current] = []
            continue
        if current is None:
            if stripped:
                raise PromptError(f"{path.name}: text before [system] or [user] block.")
            continue
        sections[current].append(line)

    system = "\n".join(sections.get("system", [])).strip()
    user = "\n".join(sections.get("user", [])).strip()
    if not system or not user:
        raise PromptError(f"{path.name}: needs a non-empty [system] and [user] block.")

    try:
        temperature = float(header.get("temperature", "0"))
    except ValueError as exc:
        raise PromptError(f"{path.name}: temperature must be a number.") from exc

    return PromptTemplate(
        task=task,
        version=version,
        temperature=temperature,
        description=header.get("description", ""),
        system=system,
        user=user,
        path=path,
    )


def list_prompts(directory: Path = PROMPTS_DIR) -> list[tuple[str, int]]:
    """Return every ``(task, version)`` pair found in ``directory``."""
    found: list[tuple[str, int]] = []
    for path in directory.glob("*.txt"):
        match = _FILE_NAME.match(path.name)
        if match:
            found.append((match.group("task"), int(match.group("version"))))
    return sorted(found)


def load_prompt(
    task: str,
    version: int | None = None,
    directory: Path = PROMPTS_DIR,
) -> PromptTemplate:
    """Load the highest version of ``task`` unless a version is pinned."""
    if not _TASK_NAME.match(task):
        raise PromptError(f"Invalid task name {task!r}; use lower_snake_case.")
    versions = [v for name, v in list_prompts(directory) if name == task]
    if not versions:
        raise PromptError(f"No prompt registered for task {task!r}.")
    chosen = max(versions) if version is None else version
    if chosen not in versions:
        raise PromptError(f"Task {task!r} has no prompt version {chosen}.")
    return _parse(directory / f"{task}.v{chosen}.txt", task, chosen)
