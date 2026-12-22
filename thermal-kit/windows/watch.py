"""Morning note slip printer for Windows. Not yet tested on a Windows computer.

Watches ~/MorningSlips/inbox and prints PNG slips on a cat-family thermal printer
with the catprinter tool in ~/MorningSlips/catprinter.

- A file whose name starts with a date (2026-12-15.png) waits for that morning and
  prints at the time in settings.txt, or as soon as the Mac is awake after it.
- Any other PNG prints straight away.
- Printed slips move to ~/MorningSlips/printed.

Run:  python watch.py           keep watching (start.bat does this)
      python watch.py --test    print one test slip and stop
      python watch.py --dry     show what would print, without printing
"""
import datetime, os, re, shutil, subprocess, sys, time

ROOT = os.path.expanduser("~/MorningSlips")
INBOX = os.path.join(ROOT, "inbox")
PRINTED = os.path.join(ROOT, "printed")
MISSED = os.path.join(ROOT, "missed")
TOOL = os.path.join(ROOT, "catprinter")
SETTINGS = os.path.join(ROOT, "settings.txt")
WIDTH = 384
DATED = re.compile(r"^(\d{4}-\d{2}-\d{2})")
CHECK_EVERY = 30          # seconds between looks at the inbox
GIVE_UP_DAYS = 3          # dated slips older than this move to missed/


def say(msg):
    print(datetime.datetime.now().strftime("%H:%M  ") + msg, flush=True)


def settings():
    s = {"print_at": "07:00", "darkness": "8", "primer": "yes"}
    try:
        for line in open(SETTINGS):
            line = line.split("#", 1)[0].strip()
            if "=" in line:
                k, v = (p.strip() for p in line.split("=", 1))
                s[k.lower()] = v
    except OSError:
        pass
    try:
        h, m = (int(x) for x in s["print_at"].split(":"))
        at = datetime.time(h, m)
    except Exception:
        at = datetime.time(7, 0)
    try:
        dark = min(10, max(1, int(s["darkness"])))
    except ValueError:
        dark = 8
    return at, dark, s["primer"].lower().startswith("y")


def prepare(path):
    """Return a copy of the image at printer width, pure black and white."""
    from PIL import Image
    im = Image.open(path).convert("L")
    if im.width != WIDTH:
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    im = im.point(lambda v: 0 if v < 150 else 255).convert("1")
    out = os.path.join(ROOT, ".ready.png")
    im.save(out)
    return out


def blank():
    from PIL import Image
    out = os.path.join(ROOT, ".primer.png")
    Image.new("1", (WIDTH, 8), 1).save(out)
    return out


def send(png, darkness):
    # Heat tops out at 0x7FFF: these printers print almost blank above it.
    # Darkness 8 (the default) sends 0x6666, about 40% of the full range.
    energy = hex(min(0x7FFF, round(0x7FFF * darkness / 10)))
    cmd = [sys.executable, os.path.join(TOOL, "print.py"), "-b", "none", "-e", energy, png]
    # The tool logs emoji; ask it for UTF-8 so Windows doesn't choke on them.
    env = dict(os.environ, PYTHONUTF8="1", PYTHONIOENCODING="utf-8")
    try:
        r = subprocess.run(cmd, cwd=TOOL, capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=120, env=env)
    except subprocess.TimeoutExpired:
        return False, "the printer didn't answer in time"
    out = (r.stdout or "") + (r.stderr or "")
    tail = out.strip().splitlines()
    # The tool exits "fine" even when it never found the printer, so read what it said.
    # A time-out after the image was sent still counts as printed, or it would print twice.
    stopped = "\U0001F6D1" in out and "Timed out while waiting for printer done" not in out
    failed = r.returncode != 0 or "Unable to find printer" in out or stopped
    last = tail[-1] if tail else ""
    last = last.encode("ascii", "ignore").decode().strip()   # plain text for the Windows console
    return (not failed), last


def print_file(path, dry=False):
    _, darkness, primer = settings()
    ready = prepare(path)
    if dry:
        say("Would print %s" % os.path.basename(path))
        return True, ""
    if primer:
        send(blank(), darkness)
    return send(ready, darkness)


def due(name, now):
    m = DATED.match(name)
    if not m:
        return "now"
    try:
        day = datetime.date.fromisoformat(m.group(1))
    except ValueError:
        return "now"
    at, _, _ = settings()
    if (now.date() - day).days > GIVE_UP_DAYS:
        return "missed"
    if now.date() > day or (now.date() == day and now.time() >= at):
        return "now"
    return "wait"


def move(path, folder):
    os.makedirs(folder, exist_ok=True)
    dest = os.path.join(folder, os.path.basename(path))
    if os.path.exists(dest):
        stem, ext = os.path.splitext(dest)
        dest = "%s-%d%s" % (stem, int(time.time()), ext)
    shutil.move(path, dest)


def sweep(state, dry=False):
    now = datetime.datetime.now()
    names = sorted(n for n in os.listdir(INBOX) if n.lower().endswith(".png") and not n.startswith("."))
    for name in names:
        path = os.path.join(INBOX, name)
        when = due(name, now)
        if when == "wait":
            if state.get("waiting") != name:
                at, _, _ = settings()
                say("%s is ready and will print at %s on its date." % (name, at.strftime("%H:%M")))
                state["waiting"] = name
            continue
        if when == "missed":
            say("%s is more than %d days old, moved to missed." % (name, GIVE_UP_DAYS))
            move(path, MISSED)
            continue
        ok, info = print_file(path, dry)
        if ok:
            say("Printed %s" % name)
            if not dry:
                move(path, PRINTED)
            state["fails"] = 0
        else:
            state["fails"] = state.get("fails", 0) + 1
            if state["fails"] == 1 or state["fails"] % 20 == 0:
                say("Couldn't reach the printer (%s). Switch it on and close its phone app; I'll keep trying." % (info or "no answer"))
        return   # one slip per round


def test_print():
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("L", (WIDTH, 150), 255)
    d = ImageDraw.Draw(im)
    try:
        f = ImageFont.truetype(os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", "courbd.ttf"), 26)
    except OSError:
        f = ImageFont.load_default()
    d.rectangle([4, 4, WIDTH - 5, 145], outline=0, width=3)
    d.text((24, 30), "MORNING NOTE", font=f, fill=0)
    d.text((24, 80), "Test print: OK", font=f, fill=0)
    path = os.path.join(ROOT, ".test.png")
    im.save(path)
    ok, info = print_file(path)
    say("Test print sent." if ok else "Test print failed: %s" % info)
    return 0 if ok else 1


def main():
    for folder in (INBOX, PRINTED):
        os.makedirs(folder, exist_ok=True)
    if "--test" in sys.argv:
        sys.exit(test_print())
    dry = "--dry" in sys.argv
    at, _, _ = settings()
    say("Slip printer running. Watching %s. Dated slips print from %s. Minimise this window." % (INBOX, at.strftime("%H:%M")))
    state = {}
    while True:
        try:
            sweep(state, dry)
        except Exception as e:  # never let one bad round stop the printer
            say("Problem this round: %s" % e)
        if dry and "--once" in sys.argv:
            break
        time.sleep(CHECK_EVERY)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped.")
