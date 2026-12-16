#!/bin/bash
# normalizzazione in due passate: raw3/<nome>.mp3 -> ../_out/<nome>.mp3
set -e
mkdir -p ../_out
for n in "$@"; do
  IN=raw3/$n.mp3; OUT=../_out/$n.mp3
  J=$(ffmpeg -hide_banner -i $IN -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
  g(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
  ffmpeg -hide_banner -loglevel error -y -i $IN -af "loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" -ar 44100 -ac 1 -b:a 128k $OUT
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $OUT)
  printf "%s %d:%02d\n" $n $(( ${d%.*}/60 )) $(( ${d%.*}%60 ))
done
