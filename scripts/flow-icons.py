#!/usr/bin/env python3
"""Generate every Flow app icon, splash and in-app logo from the Flow "F" mark.

The mark is the one the Flow webapp uses (webapp/channels/src/images/logo.svg):
a navy circle with a white "F". Geometry below is copied from that SVG path
(viewBox 0 0 30 30 for the mark: circle centre 15,15 r 13).

Writes to assets/override/release + assets/override/images (the white-label
source of truth that fastlane's replace_assets copies), and then copies the
same files into the native ios/ and android/ trees, because EAS Build does
not run fastlane.

Run: python3 scripts/flow-icons.py   (needs Pillow)
"""
import json
import os
import shutil

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAVY = (0x1E, 0x32, 0x5C, 255)
WHITE = (255, 255, 255, 255)
LIGHT_BG = (255, 255, 255, 255)
DARK_BG = (0x09, 0x0A, 0x0B, 255)
SS = 4  # supersampling factor

# The F, as rectangles in the SVG's 30-unit space.
F_RECTS = [
    (10.5, 8.0, 14.1, 22.0),   # stem
    (10.5, 8.0, 20.5, 11.2),   # top bar
    (14.1, 13.8, 19.7, 17.0),  # middle bar
]


def _render(size, *, background=None, circle=True, f_color=WHITE, circle_frac=1.0, circle_color=NAVY):
    """Draw the mark on a size x size canvas.

    circle_frac: diameter of the mark's circle as a fraction of the canvas.
    background: fill colour for the whole canvas, or None for transparent.
    """
    big = size * SS
    img = Image.new('RGBA', (big, big), background or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    diameter = big * circle_frac
    off = (big - diameter) / 2
    scale = diameter / 26.0  # the circle spans 2..28 in SVG units

    def pt(x, y):
        return off + (x - 2) * scale, off + (y - 2) * scale

    if circle:
        d.ellipse([off, off, off + diameter, off + diameter], fill=circle_color)
    for x0, y0, x1, y1 in F_RECTS:
        d.rectangle([*pt(x0, y0), *pt(x1, y1)], fill=f_color)
    return img.resize((size, size), Image.LANCZOS)


def _save(img, rel, rgb=False):
    path = os.path.join(ROOT, 'assets/override', rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    (img.convert('RGB') if rgb else img).save(path, optimize=True)


def ios_icons():
    contents = json.load(open(os.path.join(ROOT, 'ios/Mattermost/Images.xcassets/AppIcon.appiconset/Contents.json')))
    for entry in contents['images']:
        name = entry.get('filename')
        if not name:
            continue
        pts = float(entry['size'].split('x')[0])
        px = round(pts * int(entry['scale'].rstrip('x')))
        # App Store icons must be opaque and full-bleed; iOS applies the mask.
        _save(_render(px, background=NAVY, circle=False), f'release/icons/ios/{name}', rgb=True)


def android_icons():
    dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    for name, k in dens.items():
        base = f'release/icons/android/mipmap-{name}'
        legacy = _render(round(48 * k), circle_frac=0.92)
        _save(legacy, f'{base}/ic_launcher.png')
        _save(legacy, f'{base}/ic_launcher_round.png')
        _save(Image.new('RGBA', (round(108 * k),) * 2, NAVY), f'{base}/ic_launcher_background.png')
        # Adaptive foreground: 108dp canvas, keep the F inside the 66dp safe zone.
        _save(_render(round(108 * k), circle=False, circle_frac=66 / 108), f'{base}/ic_launcher_foreground.png')
        # Notification icon: white silhouette only (Android tints it).
        _save(_render(round(22 * k), circle=True, f_color=(0, 0, 0, 0), circle_color=WHITE), f'{base}/ic_notification.png')


def splash():
    sp = 'release/splash_screen'
    for suffix, k in (('', 1), ('@2x', 2), ('@3x', 3)):
        mark = _render(300 * k, circle_frac=0.6)
        _save(mark, f'{sp}/ios/SplashIcon.imageset/SplashIcon{suffix}.png')
        _save(mark, f'{sp}/ios/SplashIcon.imageset/SplashIcon_Dark{suffix}.png')
        _save(Image.new('RGBA', (896 * k,) * 2, LIGHT_BG), f'{sp}/ios/SplashBackground.imageset/SplashBackground{suffix}.png', rgb=True)
        _save(Image.new('RGBA', (896 * k,) * 2, DARK_BG), f'{sp}/ios/SplashBackground.imageset/SplashBackgroundDark{suffix}.png', rgb=True)
    _save(_render(667, circle_frac=0.6), f'{sp}/ios/splash.png')
    for name, k in {'mdpi': 1, 'hdpi': 2, 'xhdpi': 3, 'xxhdpi': 4, 'xxxhdpi': 5}.items():
        mark = _render(96 * k, circle_frac=0.6)
        bg_px = {1: 896, 2: 1792}.get(k, 2688)
        _save(mark, f'{sp}/android/drawable-{name}/splash.png')
        _save(mark, f'{sp}/android/drawable-night-{name}/splash.png')
        _save(Image.new('RGBA', (bg_px,) * 2, LIGHT_BG), f'{sp}/android/drawable-{name}/splash_background.png', rgb=True)
        _save(Image.new('RGBA', (bg_px,) * 2, DARK_BG), f'{sp}/android/drawable-night-{name}/splash_background.png', rgb=True)


def in_app():
    _save(_render(667), 'images/logo.png')
    _save(_render(152), 'images/icon.png')


def copy_native():
    o = os.path.join(ROOT, 'assets/override/release')
    xc = os.path.join(ROOT, 'ios/Mattermost/Images.xcassets')
    shutil.copytree(f'{o}/icons/ios', f'{xc}/AppIcon.appiconset', dirs_exist_ok=True)
    for s in ('SplashIcon.imageset', 'SplashBackground.imageset'):
        shutil.copytree(f'{o}/splash_screen/ios/{s}', f'{xc}/{s}', dirs_exist_ok=True)
    res = os.path.join(ROOT, 'android/app/src/main/res')
    shutil.copytree(f'{o}/icons/android', res, dirs_exist_ok=True)
    shutil.copytree(f'{o}/splash_screen/android', res, dirs_exist_ok=True)


if __name__ == '__main__':
    ios_icons()
    android_icons()
    splash()
    in_app()
    copy_native()
    # Self-check: App Store rejects an icon with an alpha channel.
    marketing = Image.open(os.path.join(ROOT, 'ios/Mattermost/Images.xcassets/AppIcon.appiconset/iTunesArtwork@2x.png'))
    assert marketing.size == (1024, 1024) and marketing.mode == 'RGB', marketing.mode
    print('Flow icons generated')
