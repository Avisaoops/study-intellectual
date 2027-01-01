"""Prepare the single Compose backend before serving requests."""
import os
import subprocess
import sys

command = sys.argv[1:]
if command[0] == "gunicorn" or command[:3] == ["python", "manage.py", "runserver"]:
    for task in ("migrate", "collectstatic"):
        subprocess.run([sys.executable, "manage.py", task, "--noinput"], check=True)
os.execvp(command[0], command)
