#!/usr/bin/env python3
"""Deploy SPA dist builds to partilot.es (root) and partilot.es/panel via SFTP.

Expects:
  dist-panel/  -> build with VITE_BASE=/panel/
  dist-root/   -> build with VITE_BASE=/
"""
from __future__ import annotations

import os
from pathlib import Path

import paramiko

HOST = "200.234.233.224"
USER = "root"
PASSWORD = os.environ.get("PARTILOT_SSH_PASSWORD", "T^t#hJqQEhD4sBy1V^#n")
OWNER = "partilot.es_unprrxqizxs"
GROUP = "psacln"

ROOT = Path(__file__).resolve().parents[1]
DIST_PANEL = ROOT / "dist-panel"
DIST_ROOT = ROOT / "dist-root"
REMOTE_PANEL = "/var/www/vhosts/partilot.es/httpdocs/panel"
REMOTE_ROOT = "/var/www/vhosts/partilot.es/httpdocs"


def ensure_dir(sftp: paramiko.SFTPClient, path: str) -> None:
    parts = path.strip("/").split("/")
    cur = ""
    for part in parts:
        cur += "/" + part
        try:
            sftp.stat(cur)
        except FileNotFoundError:
            sftp.mkdir(cur)


def upload_tree(sftp: paramiko.SFTPClient, local: Path, remote: str) -> int:
    count = 0
    ensure_dir(sftp, remote)
    for root, dirs, files in os.walk(local):
        rel = Path(root).relative_to(local).as_posix()
        remote_root = remote if rel == "." else f"{remote}/{rel}"
        ensure_dir(sftp, remote_root)
        for d in dirs:
            ensure_dir(sftp, f"{remote_root}/{d}")
        for name in files:
            local_path = Path(root) / name
            remote_path = f"{remote_root}/{name}"
            sftp.put(str(local_path), remote_path)
            count += 1
            print(f"  {remote_path}")
    return count


def chown(client: paramiko.SSHClient, remote: str) -> None:
    cmd = (
        f"chown -R {OWNER}:{GROUP} {remote} && "
        f"find {remote} -type d -exec chmod 755 {{}} + && "
        f"find {remote} -type f -exec chmod 644 {{}} +"
    )
    _, stdout, stderr = client.exec_command(cmd)
    code = stdout.channel.recv_exit_status()
    err = stderr.read().decode("utf-8", errors="replace").strip()
    if code != 0:
        raise SystemExit(f"chown/chmod failed for {remote} ({code}): {err}")


def main() -> None:
    if not DIST_PANEL.is_dir():
        raise SystemExit(f"Missing {DIST_PANEL}")
    if not DIST_ROOT.is_dir():
        raise SystemExit(f"Missing {DIST_ROOT}")

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASSWORD, timeout=30)
    try:
        # Panel: replace hashed assets to avoid stale chunks.
        client.exec_command(
            f"rm -rf {REMOTE_PANEL}/assets && mkdir -p {REMOTE_PANEL}/assets"
        )[1].channel.recv_exit_status()

        # Root: only refresh SPA entry + assets; keep legal/.well-known/etc.
        client.exec_command(
            f"rm -rf {REMOTE_ROOT}/assets && mkdir -p {REMOTE_ROOT}/assets"
        )[1].channel.recv_exit_status()

        sftp = client.open_sftp()
        try:
            print(f"Deploying {DIST_PANEL} -> {REMOTE_PANEL}")
            n_panel = upload_tree(sftp, DIST_PANEL, REMOTE_PANEL)
            print(f"Deploying {DIST_ROOT} -> {REMOTE_ROOT} (index.html + assets)")
            n_root = 0
            # Upload root index.html
            sftp.put(str(DIST_ROOT / "index.html"), f"{REMOTE_ROOT}/index.html")
            n_root += 1
            print(f"  {REMOTE_ROOT}/index.html")
            # Optional root icons/favicon from build
            for name in ("favicon.svg", "icons.svg"):
                local = DIST_ROOT / name
                if local.is_file():
                    sftp.put(str(local), f"{REMOTE_ROOT}/{name}")
                    n_root += 1
                    print(f"  {REMOTE_ROOT}/{name}")
            assets = DIST_ROOT / "assets"
            if assets.is_dir():
                n_root += upload_tree(sftp, assets, f"{REMOTE_ROOT}/assets")
        finally:
            sftp.close()

        chown(client, REMOTE_PANEL)
        chown(client, f"{REMOTE_ROOT}/index.html")
        chown(client, f"{REMOTE_ROOT}/assets")
        for name in ("favicon.svg", "icons.svg"):
            client.exec_command(
                f"test -f {REMOTE_ROOT}/{name} && chown {OWNER}:{GROUP} {REMOTE_ROOT}/{name} || true"
            )[1].channel.recv_exit_status()

        print(f"OK: panel={n_panel} files, root={n_root} files")
    finally:
        client.close()


if __name__ == "__main__":
    main()
