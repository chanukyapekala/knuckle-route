#!/usr/bin/env python3
"""Inline css and js into one shareable file: dist/knuckle-route.html"""
import re
from pathlib import Path

root = Path(__file__).parent
html = (root / "index.html").read_text(encoding="utf-8")
html = re.sub(r'<link rel="stylesheet" href="(.+?)">', lambda m: f"<style>\n{(root / m[1]).read_text(encoding='utf-8')}</style>", html)
html = re.sub(r'<script src="(.+?)"></script>', lambda m: f"<script>\n{(root / m[1]).read_text(encoding='utf-8')}</script>", html)
out = root / "dist" / "knuckle-route.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(f"{out.relative_to(root)}: {out.stat().st_size / 1024:.0f} KB")
