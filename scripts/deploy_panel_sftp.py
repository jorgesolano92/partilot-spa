#!/usr/bin/env python3
"""Deploy dist/ to partilot.es/httpdocs/panel via SFTP."""
from __future__ import annotations

import os
import stat
from pathlib import Path

import paramiko

HOST = "200.234.233.224"
USER = "root"
PASSWORD = os.environ.get("PARTILOT_SSH_PASSWORD", "T^t#hJqQEhD4sBy1V^#n")
REMOTE_DIR = "/var/www/vhosts/partilot.es/httpdocs/panel"
LOCAL_DIST = Path(__file__).resolve().parents[1] / "dist"
OWNER = "partilot.es_unprrxqizxs"
GROUP = "psacln"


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


def main() -> None:
    if not LOCAL_DIST.is_dir():
        raise SystemExit(f"Missing dist: {LOCAL_DIST}")

    print(f"Deploying {LOCAL_DIST} -> {REMOTE_DIR}")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASSWORD, timeout=30)
    try:
        # Clear previous hashed assets to avoid stale chunks.
        client.exec_command(
            f"rm -rf {REMOTE_DIR}/assets && mkdir -p {REMOTE_DIR}/assets"
        )[1].channel.recv_exit_status()

        sftp = client.open_sftp()
        try:
            n = upload_tree(sftp, LOCAL_DIST, REMOTE_DIR)
        finally:
            sftp.close()

        chown_cmd = (
            f"chown -R {OWNER}:{GROUP} {REMOTE_DIR} && "
            f"find {REMOTE_DIR} -type d -exec chmod 755 {{}} + && "
            f"find {REMOTE_DIR} -type f -exec chmod 644 {{}} +"
        )
        _, stdout, stderr = client.exec_command(chown_cmd)
        code = stdout.channel.recv_exit_status()
        err = stderr.read().decode("utf-8", errors="replace").strip()
        if code != 0:
            raise SystemExit(f"chown/chmod failed ({code}): {err}")

        print(f"OK: {n} files uploaded")
    finally:
        client.close()


if __name__ == "__main__":
    main()
