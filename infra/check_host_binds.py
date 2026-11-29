"""CI guard: reject host-wide port publications in rendered Compose configs.

The guard parses ``docker compose config --format json``, not the source YAML:
profiles, ``extends``/``!override`` and ``${VAR}`` interpolation have already
been applied, so a binding that only becomes public after expansion cannot slip
through. A plain text search would miss that (and would flag comments).

Only loopback host IPs are accepted. ``PUBLIC_PORTS`` is the explicit exception
allow-list; it is deliberately EMPTY for KNTista: there is no reverse proxy or
other public ingress in this repository, so every published port must stay on
127.0.0.1/::1. Adding an exception requires a concrete justification in the
dict below, reviewed together with the port change.

Usage: uv run --directory infra python check_host_binds.py
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any, NamedTuple

ROOT = Path(__file__).resolve().parents[1]

LOOPBACK_HOST_IPS = frozenset({"127.0.0.1", "::1", "[::1]"})

# (stack label, service, published host port) -> why this one may be public.
# No entries on purpose: this project has no public entry point. Do not add
# application, database or admin ports here -- put them behind a proxy or keep
# them private to the Compose network instead.
PUBLIC_PORTS: dict[tuple[str, str, str], str] = {}


class Stack(NamedTuple):
    """One rendered compose project and the profiles needed to see every app."""

    label: str
    file: str
    profiles: tuple[str, ...]


STACKS: tuple[Stack, ...] = (
    Stack("compose.yaml", "compose.yaml", ("prod", "dev")),
    Stack("infra/compose.ci.yaml", "infra/compose.ci.yaml", ()),
)


def render(stack: Stack) -> dict[str, Any]:
    """Return the fully rendered ``docker compose config --format json`` tree."""
    command = ["docker", "compose", "-f", stack.file]
    for profile in stack.profiles:
        command += ["--profile", profile]
    command += ["config", "--format", "json"]
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        message = result.stderr.strip() or result.stdout.strip() or "unknown error"
        raise RuntimeError(f"cannot render {stack.file}: {message}")
    return json.loads(result.stdout)


def violations(stack: str, config: dict[str, Any]) -> list[str]:
    """Find published ports that are neither loopback nor explicitly allowed."""
    problems: list[str] = []
    for service, definition in config.get("services", {}).items():
        for port in definition.get("ports") or []:
            host_ip = str(port.get("host_ip") or "").strip()
            published = str(port.get("published") or "")
            target = port.get("target", "?")
            if host_ip in LOOPBACK_HOST_IPS:
                continue
            if (stack, service, published) in PUBLIC_PORTS:
                continue
            bound = host_ip or "0.0.0.0 (all interfaces)"
            problems.append(f"{stack}: {service} publishes {published or target} on {bound}")
    return problems


def public_port_justification(stack: str, service: str, published: str) -> str | None:
    """Return the allow-list reason, or None when the port is not allowed."""
    return PUBLIC_PORTS.get((stack, service, published))


def main() -> int:
    problems: list[str] = []
    for stack in STACKS:
        problems.extend(violations(stack.label, render(stack)))
    if problems:
        print("Host-wide port publications are not allowed:")
        for problem in problems:
            print(f"  {problem}")
        print("Bind to 127.0.0.1/::1, keep the port private to the Compose network,")
        print("or add a justified exception to PUBLIC_PORTS in this script.")
        return 1
    print("Compose host bindings OK (no public ports by policy).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
