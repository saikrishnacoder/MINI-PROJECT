"""Seal a Tenor dump and its manifest with age. Only the recovery operator needs the key."""

import re
import shutil
import subprocess
import tarfile
from pathlib import Path
from tempfile import NamedTemporaryFile

DUMP = "tenor.dump"
MANIFEST = "tenor.dump.sha256.json"


def validate_recipient(recipient: str):
    if not re.fullmatch(r"age1[a-z0-9]{58}", recipient):
        raise ValueError("Use an age public recipient")


def seal(directory: Path, destination: Path, recipient: str, *, env: dict):
    validate_recipient(recipient)
    if destination.suffix != ".age":
        raise ValueError("Use an .age destination")
    with NamedTemporaryFile(dir=directory.parent) as bundle:
        with tarfile.open(fileobj=bundle, mode="w") as archive:
            for name in (DUMP, MANIFEST):
                archive.add(directory / name, arcname=name, recursive=False)
        bundle.flush()
        # Never replace an earlier backup, even if the destination is a symlink.
        with destination.open("xb") as output:
            try:
                subprocess.run(
                    ["age", "-r", recipient, bundle.name],
                    check=True,
                    stdout=output,
                    stderr=subprocess.DEVNULL,
                    stdin=subprocess.DEVNULL,
                    timeout=600,
                    env=env,
                )
                output.flush()
            except BaseException:
                destination.unlink(missing_ok=True)
                raise


def unseal(source: Path, identity: Path, directory: Path, *, env: dict):
    directory.mkdir(mode=0o700)
    with NamedTemporaryFile(dir=directory.parent) as bundle:
        subprocess.run(
            ["age", "--decrypt", "-i", str(identity.resolve()), str(source.resolve())],
            check=True,
            stdout=bundle,
            stderr=subprocess.DEVNULL,
            stdin=subprocess.DEVNULL,
            timeout=600,
            env=env,
        )
        bundle.seek(0)
        # Never unpack a path, link or metadata provided by the archive.
        with tarfile.open(fileobj=bundle, mode="r:") as archive:
            remaining = {DUMP, MANIFEST}
            for member in archive:
                if not member.isfile() or member.name not in remaining:
                    raise ValueError("Invalid recovery bundle")
                remaining.remove(member.name)
                with (
                    archive.extractfile(member) as stream,
                    (directory / member.name).open("xb") as out,
                ):
                    shutil.copyfileobj(stream, out)
            if remaining:
                raise ValueError("Incomplete recovery bundle")
