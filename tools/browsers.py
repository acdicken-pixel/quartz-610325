"""Ending a headless browser started by these tools, completely.

Killing the process a tool started isn't enough on Windows: Edge and Chrome hand the work to other processes
that outlive it. Left alone they pile up (99 by 14 Nov 2026) and keep hold of the profile folder, so a second
launch on the same profile never opens its page (the bundle smoke test's restart check failed that way).
close(process, profile) ends every browser process whose command line names that profile folder, then the
process itself. The profile folder is the tool's own temporary one, so nothing of the user's is touched.
"""
import os, subprocess, time


def close(process, profile):
    if os.name == "nt" and profile:
        name = os.path.basename(os.path.normpath(profile)).replace("'", "''")
        script = ("Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' OR Name='chrome.exe'\" | "
                  f"Where-Object {{ $_.CommandLine -like '*{name}*' }} | "
                  "ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop } catch {} }")
        try:
            subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        except Exception:
            pass
    try:
        process.kill()
        process.wait(10)
    except Exception:
        pass
    time.sleep(0.5)
