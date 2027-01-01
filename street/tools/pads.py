"""The stick and the buttons under your thumbs, worked out from a height map: turned metal, moulded rubber, glossy caps, lit from a soft box.
python3 tools/pads.py [name ...]  writes assets/pads/*.webp"""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
hexc = lambda c: np.array([(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
nrm = lambda v: v / np.linalg.norm(v)

class Sheet:
    def __init__(s, out, ss=3):
        s.out, s.n = out, out * ss; g = (np.arange(s.n) + .5) / s.n * 2 - 1; s.x, s.y = np.meshgrid(g, g); s.r = np.hypot(s.x, s.y); s.a = np.arctan2(s.y, s.x)
        z = np.zeros_like(s.x); s.h, s.rough, s.metal, s.turn, s.alpha, s.glow = z.copy(), z + .5, z.copy(), z.copy(), z + 1, z.copy(); s.col = np.zeros((*z.shape, 3)) + .01; s.coat = z.copy(); s.emit = hexc('#ff9d1e')
        rng = np.random.default_rng(7); s.noise = blur(rng.standard_normal(z.shape), 1.1) * 3; s.ring = blur(rng.standard_normal(6000), 1.6) * 2
    def put(s, m, h=None, col=None, rough=None, metal=None, turn=None, coat=None):
        """m: where, 0 to 1"""
        mix = lambda a, b: a * (1 - m) + b * m
        if h is not None: s.h = mix(s.h, h)
        if col is not None: s.col = s.col * (1 - m[..., None]) + hexc(col) * m[..., None]
        for k, v in dict(rough=rough, metal=metal, turn=turn, coat=coat).items():
            if v is not None: setattr(s, k, mix(getattr(s, k), v))
    def light(s, ao=1.0, shadow=1.0):
        n, px = s.n, 2 / s.n; gy, gx = np.gradient(s.h, px); turned = s.ring[np.clip((s.r * 2600).astype(int), 0, 5999)] * s.turn
        ux, uy = np.cos(s.a), np.sin(s.a); gx = gx + turned * .10 * ux; gy = gy + turned * .10 * uy
        N = np.stack([-gx, -gy, np.ones_like(gx)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); R = np.stack([2 * N[..., 2] * N[..., 0], 2 * N[..., 2] * N[..., 1], 2 * N[..., 2] ** 2 - 1], -1)
        occ = np.ones_like(s.h)
        for sig, k in ((n * .012, 5), (n * .035, 3.2), (n * .08, 2)): occ *= np.clip(1 - np.maximum(0, blur(s.h, sig) - s.h) * k * ao, .12, 1)
        L = nrm(np.array([-.42, -.72, .72])); lit = np.zeros_like(s.h)
        for t in np.linspace(.01, .5, 26): # does something stand between here and the lamp
            ox, oy = int(round(-L[0] * t / px)), int(round(-L[1] * t / px)); q = np.roll(s.h, (oy, ox), (0, 1)); lit = np.maximum(lit, np.clip((q - s.h - L[2] * t) / (.03 + t * .14), 0, 1))
        sun = 1 - blur(lit, n * .006) * .85 * shadow
        up = -R[..., 1]; soft = .05 + s.rough * .9
        def box(cx, cy, w, h, b): # a soft lamp as it shows in the surface
            d = np.clip(R[..., 2], .05, 1); X, Y = R[..., 0] / d, R[..., 1] / d; e = soft * b; return sm(-w - e, -w + e, X - cx) * (1 - sm(w - e, w + e, X - cx)) * sm(-h - e, -h + e, Y - cy) * (1 - sm(h - e, h + e, Y - cy)) * (R[..., 2] > 0)
        room = (.10 + .34 * sm(-.2, 1, up) + .05 * sm(0, 1, -up))[..., None] * np.array([.86, .95, 1.1]); room = room + (.10 * sm(.1, .9, -up))[..., None] * np.array([1.2, .85, .55])
        lamp = box(-.55, -.95, .62, .34, 1)[..., None] * np.array([1.0, .98, .94]) * 3.1 + box(1.25, .75, .2, .8, 1)[..., None] * np.array([1.0, .74, .45]) * .55; lamp = lamp / (1 + 3.2 * s.rough ** 1.4)[..., None]
        sweep = s.turn * (np.clip(np.cos(2 * (s.a - np.arctan2(L[1], L[0]))), 0, 1) ** 5 * 1.5 + np.clip(np.cos(2 * (s.a - .5)), 0, 1) ** 14 * .5) # the light runs out in two fans over turned metal
        spec = (room + lamp) * (occ * (.35 + .65 * sun))[..., None] + sweep[..., None] * np.array([1, .97, .92]) * (occ * sun)[..., None]
        F = (.04 + .96 * (1 - np.clip(N[..., 2], 0, 1)) ** 5)[..., None]; dif = np.clip(N @ L, 0, 1) * sun * 2.5 + .34 * occ * (.6 + .4 * -N[..., 1]) + np.clip(N @ nrm(np.array([.7, .6, .4])), 0, 1) * .22 * occ
        c = s.col * dif[..., None] * (1 - s.metal[..., None]) + spec * (F * (1 - s.metal[..., None]) * (1 + s.coat[..., None] * 1.2) + s.col * s.metal[..., None])
        c = c + s.glow[..., None] * s.emit; c = c * (1 + s.noise[..., None] * .03); c = 1 - np.exp(-c * 1.5); c = c ** 1.16; c = np.clip(c, 0, 1) ** (1 / 2.2); return c
    def save(s, name, **k):
        c = s.light(**k); al = np.clip(s.alpha, 0, 1); im = np.concatenate([c * al[..., None], al[..., None]], -1); q = s.n // s.out; im = im.reshape(s.out, q, s.out, q, 4).mean((1, 3)); a = im[..., 3:]; im[..., :3] = np.where(a > 0, im[..., :3] / np.maximum(a, 1e-4), 0)
        Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(f'assets/pads/{name}.webp', quality=90, method=6); print(name, os.path.getsize(f'assets/pads/{name}.webp') // 1024, 'KB')

def bezel(s, r0, r1, h=.10): # a turned metal ring with both edges rounded over
    e, w = .022, r1 - r0; m = sm(r0 - .004, r0 + .004, s.r) * (1 - sm(r1 - .004, r1 + .004, s.r)); t = np.clip((s.r - r0) / w, 0, 1); k = h * np.minimum(1, np.sqrt(np.clip(1 - (1 - np.clip(np.minimum(t, 1 - t) * w / e, 0, 1)) ** 2, 0, 1))); s.put(m, k, '#8f949b', .30, 1, 1)

def base():
    s = Sheet(372); r = s.r; s.alpha = 1 - sm(.982, .996, r); s.put(np.ones_like(r), -.34, '#0b0c0e', .55)
    bowl = -.34 + .30 * sm(.62, .86, r); s.put(1 - sm(.86, .87, r), bowl, '#15171a', .42); boot = -.33 + .20 * np.sqrt(np.clip(1 - (r / .6) ** 2, 0, 1)) + .014 * np.cos(r * 62) * sm(.6, .5, r) # the rubber boot round the shaft
    s.put(1 - sm(.585, .6, r), boot, '#101113', .7); bezel(s, .855, .985)
    for i in range(4): # four small marks let into the metal
        a = i * np.pi / 2; d = np.hypot((s.x * np.cos(a) + s.y * np.sin(a) - .92) / 1.9, s.x * -np.sin(a) + s.y * np.cos(a)); s.put(1 - sm(.0085, .0125, d), .065, '#1a1a1a', .6, 0, 0)
    s.save('base')

def cap():
    s = Sheet(228); r, a = s.r, s.a; s.alpha = 1 - sm(.972, .99, r); crest = .80; out = np.clip((r - crest) / (.985 - crest), 0, 1); rim = .30 * np.sqrt(np.clip(1 - out ** 2, 0, 1)); grip = sm(.25, .5, out) * (1 - sm(.88, 1, out)); rim = rim + grip * .020 * sm(-.35, .35, np.cos(a * 64))
    dish = .30 - .17 * (1 - np.clip(r / crest, 0, 1) ** 2.3); lip = .018 * np.exp(-((r - .70) / .014) ** 2); hx = .052; u, v = s.x / hx, s.y / (hx * .866); row = np.round(v); cu = np.round(u - (row % 2) * .5) + (row % 2) * .5; d = np.hypot((u - cu) * hx, (v - row) * hx * .866); dots = .0055 * (1 - sm(.011, .018, d)) * (1 - sm(.56, .62, r))
    s.h = np.where(r > crest, rim, dish + lip + dots); s.col[:] = hexc('#2a2c30'); s.rough[:] = .52; s.put(grip, None, '#1b1c1f', .5); s.put(1 - sm(.0, .6, r), None, '#303338', .46); s.save('cap', shadow=.6)

def key(name, press=0., lit=0., tone='#17181b'):
    s = Sheet(222); r = s.r; s.alpha = 1 - sm(.982, .996, r); s.put(np.ones_like(r), -.16, '#050506', .6); bezel(s, .83, .985, .08); R = .735 - press * .008; q = np.clip(r / R, 0, 1); top = -.02 - press * .07 + .24 * np.sqrt(np.clip(1 - q ** 2 * .9, 0, 1)) - .24 * np.sqrt(.1) + .05 * np.sqrt(np.clip(1 - q ** 10, 0, 1)); m = 1 - sm(R - .006, R + .004, r)
    s.put(m, top, '#e08a0a' if lit else tone, .16, 0, 0, 1); s.glow = lit * m * (.02 + .13 * (1 - q ** 2)) + lit * .22 * (1 - m) * (1 - sm(.74, .86, r)); s.save(name, ao=1 + press * .8)

def cross():
    s = Sheet(424); x, y, r = np.abs(s.x), np.abs(s.y), s.r; s.alpha = 1 - sm(.985, .996, r); s.put(np.ones_like(r), -.10 - .07 * (1 - r ** 2), '#121316', .5); bezel(s, .915, .985, .06); w, l, c = .268, .815, .075
    def arm(X, Y): dx, dy = X - l + c, Y - w + c; return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - c
    d0, d1 = arm(x, y), arm(y, x); k = .05; t = np.clip(.5 + .5 * (d1 - d0) / k, 0, 1); d = d1 * (1 - t) + d0 * t - k * t * (1 - t); e = .05; side = np.sqrt(np.clip(1 - (1 - np.clip(-d / e, 0, 1)) ** 2, 0, 1)); m = np.maximum(x, y)
    top = .10 + .07 * sm(.25, .8, m) - .035 * (1 - sm(.0, .25, r)); s.put(1 - sm(-.002, .004, d), -.08 + (top + .08) * side, '#1d1f23', .34, 0, 0, .5)
    for a in range(4): # a shallow groove between the middle and each arm
        u = s.x * np.cos(a * np.pi / 2) + s.y * np.sin(a * np.pi / 2); v = s.x * -np.sin(a * np.pi / 2) + s.y * np.cos(a * np.pi / 2); s.h -= .012 * np.exp(-((u - .283) / .007) ** 2) * (1 - sm(.20, .23, np.abs(v)))
    s.save('cross')

def knob(): # a turning knob, for size and for how clearly a thing shows
    s = Sheet(300); r, a = s.r, s.a; s.alpha = 1 - sm(.975, .99, r); out = np.clip((r - .8) / .18, 0, 1); flute = .035 * sm(-.3, .4, np.cos(a * 36)) * sm(0, .3, out) * (1 - sm(.85, 1, out)); s.h = .42 * np.sqrt(np.clip(1 - out ** 2.4, 0, 1)) + flute; s.col[:] = hexc('#1e2024'); s.rough[:] = .42
    s.put(1 - sm(.775, .785, r), .44 - .03 * (1 - (np.clip(r / .78, 0, 1)) ** 2), '#9a9ea5', .28, 1, 1); d = np.hypot(s.x, np.clip(np.abs(s.y + .56) - .10, 0, 1)); s.put(1 - sm(.026, .034, d), .40, '#ffb62e', .4, 0, 0); s.glow = (1 - sm(.024, .032, d)) * .6; s.save('knob', shadow=.5)

ALL = dict(base=base, cap=cap, key=lambda: key('key'), keydown=lambda: key('key-down', 1), keylit=lambda: key('key-lit', .55, 1), red=lambda: key('key-red', 0, 0, '#96150e'), cross=cross, knob=knob)
for k in sys.argv[1:] or ALL: ALL[k]()
