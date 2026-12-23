"""Tries the app on an Android emulator (run by GitHub): opens it, sets the wallpaper like a person would, and takes pictures."""
import os, re, subprocess, sys, time
apk, final = sys.argv[1], sys.argv[2]; PKG = "io.github.halburka13.evermore"; os.makedirs("shots", exist_ok=True)
def adb(*a, ok=True): return subprocess.run(["adb", *a], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=ok).stdout.decode(errors="replace")
def shot(n): open(f"shots/{n}.png", "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=subprocess.PIPE, check=True).stdout); print("picture", n)
def tap(pattern, wait=20):
    for _ in range(wait):
        adb("shell", "uiautomator", "dump", "/sdcard/u.xml", ok=False); x = adb("shell", "cat", "/sdcard/u.xml", ok=False)
        for m in re.finditer(r"<node[^>]*>", x):
            t = re.search(r'text="([^"]*)"', m[0])[1] or re.search(r'content-desc="([^"]*)"', m[0])[1]; b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', m[0])
            if re.fullmatch(pattern, t, re.I) and b: a = [int(v) for v in b.groups()]; adb("shell", "input", "tap", str((a[0] + a[2]) // 2), str((a[1] + a[3]) // 2)); print("tapped", t); return True
        time.sleep(1)
    print("NOT FOUND", pattern); return False
def cpu(label):
    def ticks():
        r = 0
        for p in adb("shell", f"ps -A -o PID,NAME | grep -E '{PKG}|webview.*sandboxed'", ok=False).split("\n"):
            q = p.split()
            if q: s = adb("shell", "cat", f"/proc/{q[0]}/stat", ok=False).rsplit(")", 1)[-1].split(); r += int(s[11]) + int(s[12]) if len(s) > 12 else 0
        return r
    a, t = ticks(), time.time(); time.sleep(15); print(f"cpu {label}: {(ticks() - a) / (time.time() - t):.1f}% of one core")
adb("root", ok=False); time.sleep(3); adb("wait-for-device")
print(adb("install", "-r", apk)); adb("logcat", "-c", ok=False)
adb("shell", "am", "start", "-W", "-n", f"{PKG}/.Settings"); time.sleep(15); shot("1-settings")
good = tap("set as wallpaper", 6)
for _ in range(3):  # a freshly started emulator can restart Google Play services, which closes every app that uses it
    if good: break
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/.Settings"); time.sleep(8); good = tap("set as wallpaper", 6)
time.sleep(20); shot("2-preview")
good &= tap("set wallpaper|set|apply"); time.sleep(2); tap("home and lock screens?|home screen( and lock screen)?", 5); time.sleep(4)
adb("shell", "input", "keyevent", "HOME"); time.sleep(20); shot("3-home")
info = adb("shell", "dumpsys", "wallpaper"); good &= f"{PKG}/.Evermore" in info or f"{PKG}/{PKG}.Evermore" in info; print("wallpaper is set:", good)
cpu("home screen"); adb("shell", "am", "start", "-a", "android.settings.SETTINGS"); time.sleep(10); cpu("hidden behind another app")
adb("shell", "input", "keyevent", "HOME"); time.sleep(1.5); shot("4-back-home")
adb("shell", "wm", "size", "1440x2304"); time.sleep(12); shot("5-tablet-tall"); adb("shell", "wm", "size", "2304x1440"); time.sleep(12); shot("6-tablet-wide"); adb("shell", "wm", "size", "reset")
adb("shell", f"kill -10 $(pidof {PKG})", ok=False); time.sleep(3)  # clear unused memory first, so a leak would show
print("\n".join(l for l in adb("shell", "dumpsys", "meminfo", PKG, ok=False).split("\n") if "TOTAL PSS" in l or "WebViews" in l))
log = adb("logcat", "-d"); open("shots/log.txt", "w").write(log); bad = [l for l in log.split("\n") if "FATAL EXCEPTION" in l or (PKG in l and "AndroidRuntime" in l)]; print("crashes:", bad); page = [l for l in log.split("\n") if "CONSOLE" in l and "Uncaught" in l]; print("page errors:", page); bad += page
if os.path.exists(final): adb("uninstall", PKG); print("signed app:", adb("install", final))
sys.exit(0 if good and not bad else 1)
