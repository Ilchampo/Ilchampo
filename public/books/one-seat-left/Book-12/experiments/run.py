"""Reproduce the Book 12 observations with isolated Docker containers."""
import argparse
import io
import shutil
import subprocess
import sys
import tarfile
import time
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
NODE = "node:24.24.0-bookworm-slim"
IMAGES = {"rabbit": "rabbitmq:4.2", "kafka": "apache/kafka:4.2.2"}
CLIENT = [
    "--read-only", "--user=1000:1000", "--workdir=/tmp",
    "--tmpfs=/tmp:rw,nosuid,nodev,size=96m,mode=1777", "--memory=256m",
    "--cap-drop=ALL", "--security-opt=no-new-privileges", "--pids-limit=48"
]


def docker(*args, data=None, timeout=180, check=True):
    proc = subprocess.run(["docker", *args], input=data, capture_output=True, timeout=timeout)
    if check and proc.returncode:
        msg = proc.stderr.decode(errors="replace") + proc.stdout.decode(errors="replace")
        raise RuntimeError(msg[-2300:])
    return proc.stdout


def client_bundle():
    # Only this disposable installer needs npm access. No host directories are mounted.
    files = io.BytesIO()
    with tarfile.open(fileobj=files, mode="w") as archive:
        for name in ("package.json", "package-lock.json", "rabbit.cjs", "kafka.cjs"):
            body = (HERE / name).read_bytes()
            info = tarfile.TarInfo(name)
            info.size = len(body)
            archive.addfile(info, io.BytesIO(body))
    return docker("run", "--rm", "-i", *CLIENT, "-e", "npm_config_cache=/tmp/cache", NODE,
                  "sh", "-ec", "tar -xf - && npm ci --no-fund --no-audit --ignore-scripts >&2 "
                  "&& tar -cf - node_modules rabbit.cjs kafka.cjs", data=files.getvalue())


def run_case(case, bundle):
    name = "book12-" + case + "-" + uuid.uuid4().hex[:12]
    client = name + "-client"
    kafka = case == "kafka"
    opts = (["--memory=1152m", "-e", "KAFKA_HEAP_OPTS=-Xms256m -Xmx384m"] if kafka else
            ["--memory=512m", "-e", "RABBITMQ_SERVER_ADDITIONAL_ERL_ARGS=+S 2:2 +sbwt none"])
    print("Starting", IMAGES[case], "in", name, flush=True)
    # No host ports, no bind mounts, no external broker network.
    try:
        docker("run", "-d", "--rm", "--name", name, "--hostname", "book12",
               "--network=none", "--security-opt=no-new-privileges", "--pids-limit=360",
               "--cpus=2", *opts, IMAGES[case], timeout=360)
        if kafka:
            for _ in range(150):
                if b"Kafka Server started" in docker("logs", "--tail", "200", name):
                    break
                time.sleep(0.75)
            else:
                raise RuntimeError("Kafka did not finish startup. Check Docker memory and CPU.")
        result = docker("run", "--rm", "-i", "--name", client,
                        "--network=container:" + name, *CLIENT, NODE,
                        "sh", "-ec", 'tar -xf - && exec node "$1"', "runner", case + ".cjs",
                        data=bundle)
        print(result.decode().rstrip(), flush=True)
    finally:
        for container in (client, name):
            docker("stop", "--time=6", container, check=False, timeout=30)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", choices=["rabbit", "kafka", "both"], nargs="?", default="both")
    chosen = parser.parse_args().case
    if not shutil.which("docker"):
        parser.error("This optional experiment needs Docker running Linux containers.")
    print("Preparing the Node clients in a disposable container.", flush=True)
    bundle = client_bundle()
    for case in (IMAGES if chosen == "both" else [chosen]):
        run_case(case, bundle)
    print("All selected checks passed.")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, subprocess.TimeoutExpired) as error:
        sys.exit(str(error))
