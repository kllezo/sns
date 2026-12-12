#!/usr/bin/env python3
"""Assemble walkthrough/build/{frames,events.json} into the final MP4 with click zooms and burned-in subtitles.
Usage: python3 walkthrough/build.py   ->  walkthrough/SNS-Foods-walkthrough.mp4 (+ .srt)
"""
import json
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, 'build')
FPS = 30
W, H = 1440, 900
UP = 2  # zoom on a 2x upscale to avoid zoompan jitter

ev = json.load(open(os.path.join(B, 'events.json')))
frames, end = ev['frames'], ev['end']

# 1) variable-timing frames -> concat list
with open(os.path.join(B, 'frames.txt'), 'w') as f:
    for i, t in enumerate(frames):
        nxt = frames[i + 1] if i + 1 < len(frames) else end
        f.write(f"file 'frames/{i:06d}.jpg'\nduration {max(nxt - t, 1) / 1000:.4f}\n")
    f.write(f"file 'frames/{len(frames) - 1:06d}.jpg'\n")

# 2) zoom expression
T = f'(on/{FPS})'
zs = sorted(ev['zooms'], key=lambda z: z['a'])
env = []
for z in zs:
    a, p, b = z['a'] / 1000, z['peak'] / 1000, z['b'] / 1000
    up = max(p - a, 0.35)
    a = p - up
    e = f"min(clip(({T}-{a:.3f})/{up:.3f},0,1),clip(({b:.3f}-{T})/0.55,0,1))"
    env.append(f"{z['z'] - 1:.3f}*({e})*({e})*(3-2*({e}))")
zoom = '1'
for e in env:
    zoom = f'max({zoom},{e})' if zoom != '1' else e
zoom = f'1+{zoom}' if env else '1'


def lerp_expr(keys, default):
    """Piecewise-linear function of time through (t, v) keys."""
    if not keys:
        return str(default)
    keys = sorted(keys)
    expr = str(keys[-1][1])
    for (t1, v1), (t2, v2) in reversed(list(zip(keys, keys[1:]))):
        if t2 - t1 < 1e-3:
            seg = str(v2)
        else:
            seg = f"({v1:.1f}+({v2 - v1:.1f})*({T}-{t1:.3f})/{t2 - t1:.3f})"
        expr = f"if(lt({T},{t2:.3f}),{seg},{expr})"
    return f"if(lt({T},{keys[0][0]:.3f}),{keys[0][1]:.1f},{expr})"


kx, ky = [], []
for z in zs:
    for t in (z['a'] / 1000, z['b'] / 1000):
        kx.append((t, z['x'] * UP))
        ky.append((t, z['y'] * UP))
cx, cy = lerp_expr(kx, W * UP / 2), lerp_expr(ky, H * UP / 2)

# 3) subtitles (ASS for styling + SRT for the client)
def ts(ms, sep):
    s, ms = divmod(int(ms), 1000)
    m, s = divmod(s, 60)
    h, m = divmod(m, 60)
    return f"{h}:{m:02d}:{s:02d}.{ms // 10:02d}" if sep == '.' else f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


caps = [c for c in ev['captions'] if c.get('end')]
ass = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Helvetica Neue,30,&H00FFFFFF,&H00FFFFFF,&H2A0F0C0A,&H00000000,0,0,0,0,100,100,0,0,3,14,0,2,220,220,46,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
srt = []
for i, c in enumerate(caps, 1):
    ass += f"Dialogue: 0,{ts(c['start'], '.')},{ts(c['end'], '.')},Sub,,0,0,0,,{c['text']}\n"
    srt.append(f"{i}\n{ts(c['start'], ',')} --> {ts(c['end'], ',')}\n{c['text']}\n")
open(os.path.join(B, 'subs.ass'), 'w').write(ass)
out_srt = os.path.join(HERE, 'SNS-Foods-walkthrough.srt')
open(out_srt, 'w').write('\n'.join(srt))

fc = (
    f"[0:v]fps={FPS},scale={W * UP}:{H * UP}:flags=lanczos,"
    f"zoompan=z='{zoom}':x='clip({cx}-iw/zoom/2,0,iw-iw/zoom)':y='clip({cy}-ih/zoom/2,0,ih-ih/zoom)':d=1:s={W}x{H}:fps={FPS},"
    f"subtitles=subs.ass,format=yuv420p[v]"
)
open(os.path.join(B, 'filter.txt'), 'w').write(fc)
out = os.path.join(HERE, 'SNS-Foods-walkthrough.mp4')
cmd = ['ffmpeg', '-v', 'error', '-stats', '-y', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
       '-filter_complex_script', 'filter.txt', '-map', '[v]',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', out]
subprocess.run(cmd, cwd=B, check=True)
print('wrote', out, 'and', out_srt, f'({len(caps)} captions, {len(zs)} zooms, {end / 1000:.1f}s)')
