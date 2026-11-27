"""
Liest die offene Baugruppe in Fusion als Baum aus und schreibt ihn als JSON.

Läuft **in Fusion** (Dienstprogramme → Skripte und Add-Ins, oder über Claude),
nicht in SoCoS. Was aus dem Baum eine Stückliste macht, steht nicht hier,
sondern in `socos/management/commands/stueckliste_aus_fusion.py` — dort ist es
getestet, hier wäre es das nicht.

Ziel: ~/Downloads/fusion-baum.json, oder der Pfad in SOCOS_BAUM.
"""

import json
import os

import adsk.core
import adsk.fusion


def _knoten(occ):
    c = occ.component
    return {
        "name": c.name,
        "sichtbar": occ.isLightBulbOn,
        "koerper": [c.bRepBodies.item(i).name for i in range(c.bRepBodies.count) if c.bRepBodies.item(i).isLightBulbOn],
        "kinder": [_knoten(occ.childOccurrences.item(j)) for j in range(occ.childOccurrences.count)],
    }


def run(_context: str):
    design = adsk.fusion.Design.cast(adsk.core.Application.get().activeProduct)
    root = design.rootComponent
    baum = {
        "datei": adsk.core.Application.get().activeDocument.name,
        "name": root.name,
        "kinder": [_knoten(root.occurrences.item(i)) for i in range(root.occurrences.count)],
    }
    ziel = os.environ.get("SOCOS_BAUM") or os.path.expanduser("~/Downloads/fusion-baum.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump(baum, f, ensure_ascii=False, indent=1)
    print(ziel)
