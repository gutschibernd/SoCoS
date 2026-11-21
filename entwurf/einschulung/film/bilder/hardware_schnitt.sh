#!/bin/zsh
# Schnitt hardware.mp4 aus dem Fusion-Funktionsablauf (nur lesen).
# Jeder Abschnitt: Quelle -ss/-t, Ausschnitt (Quellkoordinaten, 16:9) so gewählt,
# dass keine Texttafel, kein Kapitelschild und keine Fußzeile im Bild ist.
# Alle Abschnitte laufen in Originalgeschwindigkeit (25 Bilder/s, kein Bild fällt aus).
#
# F (Einsatz wechseln) beginnt erst bei Q 65,5: Davor wird die rechte Seitenwand
# abgenommen und fliegt nach rechts aus dem Bild; im Ausschnitt blieb dabei kurz
# ein einzelnes „S“ des Schriftzugs am Rand stehen und sah aus wie ein Bildfehler.
# Ab 65,5 ist die Seite offen, der Einsatz kommt genau zum Satz heraus. Ab Q 71,4
# blendet die Quelle zum Schlussbild über, darum endet F bei 71,3 und hält das
# letzte Bild 0,7 s (der Einsatz liegt da schon still).
set -e
FF=/opt/homebrew/bin/ffmpeg
Q="/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/50_Marketing_Sales/04_Media/10-Video-Material/Sopharmis_Fusion_Funktionsablauf.mp4"
AUS=${1:-/Users/bernd/Documents/GitHub/SoCoS/entwurf/einschulung/film/bilder/hardware.mp4}
CRF=${CRF:-20}
Z="scale=1600:900:flags=lanczos,setsar=1,fps=25,format=yuv420p"

# A: geschlossenes Gerät (Q 5,6) 1 s halten, dann bis 11,9 laufen (Explosionsansicht),
#    0,7 s halten. Zoom von C1 (ganzes Gerät) auf C2 (oberer Teil, ohne Tafel)
#    zwischen Szene 1,1 und 1,95 s – fertig, bevor die Tafel bei Q 6,6 einblendet.
P="clip((in/25-1.1)/0.85,0,1)"
E="($P*$P*(3-2*$P))"
WW="(1484+(1246-1484)*$E)"
A="setpts=PTS-STARTPTS,fps=25,tpad=start_duration=1.0:start_mode=clone:stop_duration=0.7:stop_mode=clone,zoompan=z='1920/$WW':x='244+(380-244)*$E':y='200+(92-200)*$E':d=1:s=1600x900:fps=25,setsar=1,format=yuv420p"

$FF -v error -y \
  -ss 5.6  -t 6.3  -i "$Q" \
  -ss 23.5 -t 3.25 -i "$Q" \
  -ss 30.5 -t 3.25 -i "$Q" \
  -ss 37.25 -t 7.5 -i "$Q" \
  -ss 47.5 -t 5.5  -i "$Q" \
  -ss 55.4 -t 6.0  -i "$Q" \
  -ss 65.5 -t 5.8  -i "$Q" \
  -ss 5.64 -t 0.04 -i "$Q" \
  -filter_complex "
[0:v]${A}[a];
[1:v]setpts=PTS-STARTPTS,crop=1287:724:0:112,${Z}[b1];
[2:v]setpts=PTS-STARTPTS,crop=1287:724:350:110,${Z}[b2];
[3:v]setpts=PTS-STARTPTS,crop=1440:810:190:225,${Z}[c];
[4:v]setpts=PTS-STARTPTS,crop=1440:810:300:225,${Z}[d];
[5:v]setpts=PTS-STARTPTS,crop=1440:810:240:225,${Z}[e];
[6:v]setpts=PTS-STARTPTS,crop=1355:762:250:105,${Z},tpad=stop_duration=0.7:stop_mode=clone[f];
[7:v]setpts=PTS-STARTPTS,crop=1484:835:0:200,${Z},trim=end_frame=1,tpad=stop_duration=9.5:stop_mode=clone[g];
[a][b1]xfade=transition=fade:duration=0.5:offset=7.5[x1];
[x1][b2]xfade=transition=fade:duration=0.5:offset=10.25[x2];
[x2][c]xfade=transition=fade:duration=0.5:offset=13.0[x3];
[x3][d]xfade=transition=fade:duration=0.5:offset=20.0[x4];
[x4][e]xfade=transition=fade:duration=0.5:offset=25.0[x5];
[x5][f]xfade=transition=fade:duration=0.5:offset=30.5[x6];
[x6][g]xfade=transition=fade:duration=0.5:offset=36.5,trim=duration=46,scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p[v]" \
  -map "[v]" -an -c:v libx264 -profile:v high -level 4.1 -preset slow -crf $CRF \
  -g 5 -keyint_min 5 -sc_threshold 0 -bf 0 -pix_fmt yuv420p -r 25 \
  -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$AUS"
