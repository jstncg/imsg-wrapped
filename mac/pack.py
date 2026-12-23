"""Puts the page into one file, which build.sh makes a part of the program (Seal.page in Seal.swift): a line of JSON, {path: [from, length]}, and behind it the files, one after the other.
Usage: python3 mac/pack.py FOLDER FILE"""
import json, os, sys

folder, out = sys.argv[1:]
at, files = {}, []
for name in sorted(os.path.relpath(os.path.join(d, f), folder) for d, _, fs in os.walk(folder) for f in fs if f != ".DS_Store"):
    data = open(os.path.join(folder, name), "rb").read()
    at[name] = [sum(map(len, files)), len(data)]
    files.append(data)
with open(out, "wb") as f:
    f.write(json.dumps(at, separators=(",", ":")).encode() + b"\n" + b"".join(files))
