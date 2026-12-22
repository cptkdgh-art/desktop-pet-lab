"""Test a built Windows EXE in clean folders, without a Rust toolchain on PATH."""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
exe = Path(sys.argv[1]).resolve()
assert exe.is_file(), exe

with tempfile.TemporaryDirectory(prefix="pet-lite-") as temp:
    for mode in ("default", "solo", "pair", "json", "invalid"):
        folder = Path(temp) / mode
        if mode == "json":
            subprocess.run(["node", "tools/create.cjs", "--lite", "--config",
                            "examples/pair.json", "--out", folder], cwd=root, check=True)
            data = json.loads((folder / "pet.json").read_text(encoding="utf-8"))
            assert data["art"]["duo"]["hug"]["frames"] == 4
            assert data["reminders"][0]["time"] == "15:00"
            # A valid profile takes precedence over a bad PNG.
            (folder / "pet.png").write_bytes(b"invalid")
        else:
            folder.mkdir()
        if mode in ("solo", "pair"):
            shutil.copyfile(root / "examples/fox.png", folder / "pet.png")
        if mode == "pair":
            shutil.copyfile(root / "examples/bird.png", folder / "buddy.png")
        if mode == "invalid":
            (folder / "pet.png").write_bytes(b"invalid")
        app = folder / "MokaPet.exe"
        shutil.copyfile(exe, app)
        run = subprocess.run([app, "--pet-smoke"], cwd=temp,
                             env={**os.environ, "PET_EXPECT": mode},
                             timeout=50, creationflags=subprocess.CREATE_NO_WINDOW)
        print(mode, "exit", run.returncode, flush=True)
        assert run.returncode == (1 if mode == "invalid" else 0), mode
