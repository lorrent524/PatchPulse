"""Original vector artwork for the offline case. No external fonts or image assets."""
from math import cos,sin,pi
from random import Random


def jewel(x,y,w):
    return f'<path transform="translate({x} {y}) scale({w})" d="M0 -1Q.08 -.08 .72 0Q.08 .08 0 1Q-.08 .08 -.72 0Q-.08 -.08 0 -1" fill="currentColor"/>'


def moth():
    # Coordinates are local to the thorax, left wing mirrored around x=0.
    s=['''<svg viewBox="0 0 520 350" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="silkmoth">
    <defs>
      <linearGradient id="wash" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#161735"/><stop offset=".48" stop-color="#34316c"/><stop offset=".85" stop-color="#6961a2"/><stop offset="1" stop-color="#ede3f3"/></linearGradient>
      <radialGradient id="lunar"><stop stop-color="#f8f2f7"/><stop offset=".84" stop-color="#f2e7ed"/><stop offset="1" stop-color="#f5dce2"/></radialGradient>
      <linearGradient id="dust" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#fbf8f0"/><stop offset=".6" stop-color="#c1bde4"/><stop offset="1" stop-color="#645b9a"/></linearGradient>
      <pattern id="scrim" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)"><path d="M0 0V3" stroke="#262344" stroke-opacity=".46" stroke-width=".66"/></pattern>
      <pattern id="minidot" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".65" fill="#655c91"/></pattern>
    </defs>
    <g transform="translate(257 170)" fill="none" stroke="#6b628d" stroke-width=".65">
     <circle r="126" stroke="none" fill="url(#lunar)"/><circle r="130"/><circle r="136" stroke-dasharray=".8 3.2"/>
     <path d="M0-158V166M-230 0H232" stroke-dasharray="2 5"/>
     <ellipse rx="227" ry="78" transform="rotate(-23)" stroke-opacity=".65"/>
     <ellipse rx="213" ry="76" transform="rotate(18)" stroke-dasharray="1 3" stroke-opacity=".6"/>
    </g><g color="#423568">''']
    for x,y,w in [(254,24,8),(488,122,8),(431,269,5),(100,80,5),(67,225,9),(129,265,3),(392,50,5),(315,313,10),(314,49,4),(30,125,5),(182,299,7)]:
        s.append(jewel(x,y,w))
    s.append('''</g><g stroke="#b72454" fill="none" stroke-width="1.5">
    <path d="M-12 267C65 273 132 210 103 181C81 159 56 198 114 222C181 249 304 177 388 138C465 103 452 13 387 40C349 58 372 122 434 160S482 207 530 188"/>
    </g><g transform="translate(257 152) rotate(-12) scale(.96)" stroke="#242143" stroke-linejoin="round">
    <g id="wing">
    <path d="M-6 10C-81 4-143 22-155 63Q-155 69-147 71Q-151 84-139 81Q-144 98-130 93Q-128 113-113 103Q-103 119-86 104C-70 109-80 148-114 164C-75 158-59 125-50 96Q-36 100-31 86Q-24 88-19 71Q-8 71-6 10Z" fill="url(#wash)" stroke-width="1.5"/>
    <path d="M-9 10Q-146-2-152 65Q-137 63-143 76Q-128 68-134 85Q-120 78-123 96Q-114 86-108 101Q-95 87-84 98C-72 104-70 132-97 154C-59 131-74 98-50 84Q-43 92-36 76Q-27 79-23 64Q-19 67-8 34Z" fill="url(#dust)"/>
    <path d="M-10 15C-92-2-144 42-144 58Q-132 53-132 66Q-116 60-119 76Q-106 69-105 85Q-92 75-81 88Q-75 81-66 89Q-58 73-47 79Q-43 66-34 67Q-24 62-10 15Z" fill="url(#scrim)"/>
    <path d="M-8 20C-82 14-137 35-130 56C-114 50-115 67-108 62Q-97 59-94 72Q-81 65-77 79Q-71 65-61 72Q-57 61-48 61Q-33 62-8 20Z" fill="url(#wash)"/>
    ''')
    for i in range(32):
        u=i/31
        x,y=-143+110*u,54+43*sin(pi*u)+4*u
        s.append(f'<path d="M-9 18Q{-67+35*u:.1f} {12+35*u:.1f} {x:.1f} {y:.1f}" fill="none" stroke="#f8f1e7" stroke-width="{.98 if i%4==0 else .44}" opacity=".72"/>')
    s.append('''<g transform="translate(-84 53) rotate(33)">
    <path fill="#f3ece7" d="M-27 0Q-10-19 12-10Q24-6 30 0Q5 21-27 0Z"/><ellipse rx="14" ry="11" fill="#28254e"/>
    <ellipse rx="9" ry="7" stroke="#fff9ee" fill="none"/><circle r="4" fill="#bd264f"/><circle r="2" cx="-4" cy="-2" fill="#fffbed" stroke="none"/>
    </g>
    <path d="M-4 0C-51-49-150-81-221-83C-211-65-205-38-197-27Q-201-16-190-10Q-193 3-181 6Q-182 22-170 24Q-164 44-152 37Q-143 53-125 44Q-112 57-94 46Q-75 54-66 42Q-35 45-4 17Z" fill="url(#wash)" stroke-width="1.6"/>
    <path d="M-9-1C-70-53-170-76-215-80C-203-64-206-43-185-26Q-187-19-178-14Q-179-3-171-1Q-168 11-159 12Q-153 25-145 22Q-133 37-123 29Q-106 41-96 32Q-75 42-66 32Q-46 36-9 13Z" fill="url(#dust)"/>
    <path d="M-15 3C-101-58-166-55-206-73Q-181-33-167-28C-159-5-130-7-119 10Q-86 31-15 11Z" fill="url(#wash)"/>
    <path d="M-16 0C-94-48-164-59-196-69C-155-27-102-13-16 9Z" fill="#eee7ec"/>
    <path d="M-8 0C-90-45-148-69-214-79Q-188-49-180-29Q-179-15-163-14Q-160 0-151-3Q-145 10-133 9Q-117 21-104 18Q-80 34-51 26L-8 9Z" fill="url(#scrim)" stroke-width=".75"/>
    <g fill="none" stroke="#29234f" stroke-width=".9">
     <path d="M-8 0C-120-71-173-48-219-81M-9 5Q-71-30-137-33L-188-10M-10 8L-112-15L-179 5M-10 12Q-64 4-107-6L-169 22M-107-6L-152 35M-137-33L-112-15L-107-6L-87 5L-126 43M-87 5L-94 46M-60 12L-66 40"/>
    </g>''')
    for i in range(42):
        u=i/41
        x=-194+131*u
        y=-31+115*u-47*u*u
        s.append(f'<path d="M-9 9Q{-75+44*u:.1f} {-16+35*u:.1f} {x:.1f} {y:.1f}" fill="none" stroke="#2c275b" stroke-width=".5" opacity=".8"/>')
    s.append('''<g transform="translate(-127 -20) rotate(16)">
    <path d="M-38-1Q-7-31 34 1Q-6 26-38-1Z" fill="#2b274f" stroke="#f9f5ee" stroke-width="1.3"/>
    <path d="M-31-1Q-4-23 27 0Q-3 19-31-1Z" fill="#fcf6ed"/>
    <ellipse cx="-3" rx="13" ry="10" fill="#252047"/>
    <ellipse cx="-3" rx="8" ry="6" fill="#a82652" stroke="#ece0df" stroke-width=".8"/>
    <path d="M-3 -7L0 0L-3 7L-6 0Z" fill="#f7f0e2" stroke="none"/>
    </g>
    <path d="M-200-43Q-155 55-68 38M-212-65Q-180 27-85 25" stroke="#f9f4f3" fill="none" stroke-dasharray="1.4 3.1" stroke-width="2"/>
    <path d="M-202-58C-186-20-156 28-86 30" stroke="#b72653" fill="none" stroke-width="1.4"/>
    ''')
    for x,y,w in [(-190,-26,2),(-183,-9,2.4),(-175,4,3),(-163,19,3.8),(-151,31,4),(-127,38,5),(-98,41,4),(-75,40,2.4),(-142,67,2),(-131,78,2),(-120,88,2.6),(-106,96,3),(-91,98,2.6)]:
        s.append(f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{w*.68}" fill="#f9f6ec" stroke="none" transform="rotate(26 {x} {y})"/>')
    s.append('''<path d="M-5-13 Q-20-54-56-63 Q-78-66-72-54" fill="none" stroke-width="1.3"/><circle cx="-72" cy="-54" r="2" fill="#312752"/>
    ''')
    for i in range(24):
        t=i/25
        x=-5-30*t-21*t*t
        y=-13-82*t+32*t*t
        s.append(f'<path d="M{x:.1f} {y:.1f}l{-4-sin(pi*t)*7:.1f} -1m{4+sin(pi*t)*7:.1f} 1l2 {-5*sin(pi*t):.1f}" fill="none" stroke-width=".65"/>')
    s.append('''</g><use href="#wing" transform="scale(-1 1)"/>
     <path d="M0-18C-17-10-13 18-6 40L0 65L7 39C15 9 15-11 0-18Z" fill="#27244f" stroke-width="1.4"/>
     <path d="M-3-11Q-6 16 0 57L3 5Z" fill="url(#dust)"/>
     <circle cy="-12" r="8" fill="#241f3f"/><path d="M-3-16L0-10L3-16" stroke="#eee6e0" fill="none"/>
     <path d="M-11 12Q0 21 11 12M-10 21Q0 29 10 21M-8 29Q0 37 8 29M-6 37Q0 44 6 37M-4 46Q0 50 4 46" stroke="#e0cfd2" fill="none"/>
     <circle cy="1" r="6" fill="#b12254" stroke="#eee5e6" stroke-width="1.3"/>
    </g>
    <g fill="none" stroke="#bd1d57" stroke-width="1.6"><path d="M-15 269C71 275 130 210 103 181M212 246C322 280 340 177 400 189C444 200 431 234 386 223C317 206 309 243 267 249Q234 254 212 246" /></g>
    <g transform="translate(348 236) rotate(-19)"><path d="M-83 0L73-2Q86 1 73 2Z" fill="#342558"/><ellipse cx="70" rx="6" ry="1" fill="#fff7e2"/></g>
    </svg>''')
    return ''.join(s)


def logo():
    return '''<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7"><path d="M23 23C-4-19-3 36 23 23C-20 39 15 56 23 23C30-7 58-1 35 17C15 31 29 55 42 39C55 20 9 35 23 23Z"/><path d="M9 10L39 39M9 41L39 7" stroke-width="1"/></g><path fill="#ae1444" d="M24 13L27 21L34 24L27 26L24 35L21 26L14 24L21 21Z"/></svg>'''
