"""Unit tests for the rendered-Compose host-bind guard.

No Docker daemon is needed: the fixtures below have the exact shape of
``docker compose config --format json`` output, which is what the guard parses.
Run from the repository root with:

    uv run --directory infra python -m unittest discover -s . -p 'test_*.py'
"""

from __future__ import annotations

import unittest
from typing import Any
from unittest.mock import patch

from check_host_binds import PUBLIC_PORTS, public_port_justification, violations


def port(target: int, published: str, host_ip: str | None = None) -> dict[str, Any]:
    """One entry from a rendered ``ports:`` list."""
    entry: dict[str, Any] = {
        "mode": "ingress",
        "target": target,
        "published": published,
        "protocol": "tcp",
    }
    if host_ip is not None:
        entry["host_ip"] = host_ip
    return entry


def rendered(**services: list[dict[str, Any]]) -> dict[str, Any]:
    """A minimal rendered compose tree: ``{"services": {"name": {"ports": [...]}}}``."""
    return {"services": {name: {"ports": ports} for name, ports in services.items()}}


class BindGuardTests(unittest.TestCase):
    def test_positive_rendered_config(self) -> None:
        config = rendered(
            postgres=[port(5432, "5432", "127.0.0.1")],
            back=[port(3000, "5000", "127.0.0.1")],
            front=[port(3000, "3000", "127.0.0.1")],
        )
        self.assertEqual(violations("compose.yaml", config), [])

    def test_negative_explicit_all_interfaces(self) -> None:
        config = rendered(back=[port(3000, "5000", "0.0.0.0")])
        self.assertEqual(
            violations("compose.yaml", config),
            ["compose.yaml: back publishes 5000 on 0.0.0.0"],
        )

    def test_negative_implicit_all_interfaces(self) -> None:
        # A mapping with no `host_ip` is how compose renders an unqualified
        # "5000:3000": it is published on every interface.
        config = rendered(back=[port(3000, "5000")])
        self.assertEqual(
            violations("compose.yaml", config),
            ["compose.yaml: back publishes 5000 on 0.0.0.0 (all interfaces)"],
        )

    def test_ipv6_loopback_and_wildcards(self) -> None:
        config = rendered(
            postgres=[port(5432, "15432", "::1")],
            front=[port(3000, "15000", "[::1]")],
        )
        self.assertEqual(violations("infra/compose.ci.yaml", config), [])
        for wide in ("::", "[::]", "localhost"):
            bad = rendered(front=[port(3000, "15000", wide)])
            self.assertEqual(len(violations("infra/compose.ci.yaml", bad)), 1)

    def test_unpublished_services_are_ignored(self) -> None:
        config = {"services": {"postgres": {}, "back": {"ports": []}, "front": {}}}
        self.assertEqual(violations("compose.yaml", config), [])

    def test_ci_stack_loopback_is_unchanged(self) -> None:
        config = rendered(
            postgres=[port(5432, "15432", "127.0.0.1")],
            back=[port(3000, "15001", "127.0.0.1")],
            front=[port(3000, "15000", "127.0.0.1")],
        )
        self.assertEqual(violations("infra/compose.ci.yaml", config), [])

    def test_allow_list_is_empty_by_policy(self) -> None:
        # KNTista has no public ingress. There must be no shipped exception,
        # otherwise a real service could silently become world-reachable.
        self.assertEqual(PUBLIC_PORTS, {})
        self.assertIsNone(public_port_justification("compose.yaml", "front", "3000"))

    def test_allow_list_logic_with_temporary_exception(self) -> None:
        # Exercise the exception path without weakening the shipped policy.
        reason = "Test-only proxy entry point; never shipped."
        with patch.dict(
            PUBLIC_PORTS,
            {("compose.yaml", "proxy", "80"): reason},
            clear=False,
        ):
            allowed = rendered(proxy=[port(80, "80")])
            self.assertEqual(violations("compose.yaml", allowed), [])
            self.assertEqual(
                public_port_justification("compose.yaml", "proxy", "80"), reason
            )
            # Keyed by service AND published port: another port on the same
            # service, or the same port on another service, still fails.
            self.assertEqual(
                len(violations("compose.yaml", rendered(proxy=[port(8443, "8443")]))), 1
            )
            self.assertEqual(
                len(violations("compose.yaml", rendered(front=[port(80, "80")]))), 1
            )
        self.assertEqual(PUBLIC_PORTS, {})


if __name__ == "__main__":
    unittest.main()
