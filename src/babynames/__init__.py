"""Data pipeline for the Baby Names Explorer (see docs/DESIGN.md)."""


def main() -> None:
    from .cli import main as cli_main

    raise SystemExit(cli_main())
