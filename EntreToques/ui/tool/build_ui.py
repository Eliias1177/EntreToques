"""Compila la interfaz Flutter y la integra con el motor local existente."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys

ui = Path(__file__).resolve().parents[1]
project = ui.parent
default_dest = project / "app/src/main/assets" if (project / "app").is_dir() else project / "dist"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--dest", type=Path, default=default_dest)
parser.add_argument("--prepared", action="store_true", help="Usar la compilación existente en ui/build/web")
args = parser.parse_args()
dest = args.dest.resolve()
if not (dest / "analyze.mjs").is_file():
    sys.exit("Selecciona la carpeta de recursos que ya contiene analyze.mjs y sus modelos.")
if not args.prepared:
    flutter = shutil.which("flutter")
    if not flutter:
        sys.exit("Agrega Flutter al PATH para compilar la interfaz.")
    subprocess.run([flutter, "pub", "get"], cwd=ui, check=True)
    subprocess.run([flutter, "build", "web", "--release", "--no-web-resources-cdn",
                    "--pwa-strategy=none", "--no-pub"], cwd=ui, check=True)
built = ui / "build/web"
ui_files = ["index.html", "main.dart.js", "flutter_bootstrap.js", "style.css", "bridge.mjs",
            "video-surface.mjs", "canvaskit/canvaskit.js", "canvaskit/canvaskit.wasm"]
ui_files.extend(p.relative_to(built).as_posix() for p in sorted((built / "assets").rglob("*")) if p.is_file())
for path in ui_files:
    if not (built / path).is_file():
        sys.exit(f"Falta un recurso compilado: {path}")
for path in ui_files:
    filepath = dest / path
    filepath.parent.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(built / path, filepath)

backend = ["store.mjs", "models.mjs", "events.mjs", "flights.mjs", "optics.mjs", "analyze.mjs",
           "decode.mjs", "vision-assets.json", "icon-192.png", "icon-512.png", "ball.png", "app.webmanifest"]
shell = sorted(ui_files + backend)
version = hashlib.sha256()
for rel in shell:
    version.update(rel.encode())
    version.update((dest / rel).read_bytes())
cache = "entretoques-app-" + version.hexdigest()[:14]
template = (ui / "tool/sw.template.js").read_text(encoding="utf-8")
(dest / "sw.js").write_text(template.replace("__CACHE__", json.dumps(cache))
                            .replace("__SHELL__", json.dumps(["./"] + ["./" + s for s in shell])), encoding="utf-8")
print(f"Interfaz lista en {dest}")
