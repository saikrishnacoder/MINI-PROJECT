#!/usr/bin/env python3
"""Concurrent smoke load test for a deployed Tenor API or health endpoint.

Usage:
    python3 scripts/load_test.py https://your-app.vercel.app/api/v1/health \\
        --requests 200 --concurrency 20

Reports status counts and p50/p95/p99 latency without third-party packages.
"""

from __future__ import annotations

import argparse
import statistics
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor


def fetch(url: str, timeout: float) -> tuple[int, float]:
    started = time.perf_counter()
    request = urllib.request.Request(url, headers={"User-Agent": "tenor-load-test/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            response.read()
            status = response.status
    except urllib.error.HTTPError as error:
        status = error.code
    except (urllib.error.URLError, TimeoutError, OSError):
        status = 0
    return status, (time.perf_counter() - started) * 1000


def percentile(values: list[float], fraction: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, round((len(ordered) - 1) * fraction)))
    return ordered[index]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="HTTP(S) endpoint to exercise (GET only)")
    parser.add_argument("--requests", type=int, default=100, help="total requests (default 100)")
    parser.add_argument("--concurrency", type=int, default=10, help="parallel workers (default 10)")
    parser.add_argument("--timeout", type=float, default=10.0, help="per-request timeout seconds")
    parser.add_argument(
        "--max-error-rate",
        type=float,
        default=0.01,
        help="exit non-zero above this failed-request ratio (default 0.01)",
    )
    parser.add_argument(
        "--max-p95-ms",
        type=float,
        default=0.0,
        help="optional p95 latency budget in milliseconds (0 disables)",
    )
    args = parser.parse_args(argv)
    if args.requests < 1 or args.concurrency < 1:
        parser.error("--requests and --concurrency must be at least 1")

    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        results = list(pool.map(lambda _: fetch(args.url, args.timeout), range(args.requests)))
    elapsed = time.perf_counter() - started

    latencies = [latency for status, latency in results if status != 0]
    failures = [status for status, _ in results if not 200 <= status < 300]
    statuses: dict[int, int] = {}
    for status, _ in results:
        statuses[status] = statuses.get(status, 0) + 1

    error_rate = len(failures) / len(results)
    p95 = percentile(latencies, 0.95)
    print(f"url: {args.url}")
    print(f"requests: {len(results)} concurrency: {args.concurrency} elapsed: {elapsed:.2f}s")
    print(
        "statuses: "
        + ", ".join(f"{key or 'network-error'}={value}" for key, value in sorted(statuses.items()))
    )
    print(
        "latency ms: "
        f"mean={statistics.fmean(latencies) if latencies else 0:.1f} "
        f"p50={percentile(latencies, 0.5):.1f} p95={p95:.1f} p99={percentile(latencies, 0.99):.1f}"
    )
    print(f"error rate: {error_rate:.2%}")

    if error_rate > args.max_error_rate:
        print(f"FAIL: error rate exceeds {args.max_error_rate:.2%}", file=sys.stderr)
        return 1
    if args.max_p95_ms and p95 > args.max_p95_ms:
        print(f"FAIL: p95 {p95:.1f}ms exceeds {args.max_p95_ms:.1f}ms", file=sys.stderr)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
