#!/bin/sh
# Fake-camera files for the real-hands journey: one Y4M per camera sign, made from its ISLRTC H.264 clip.
#
#   sh eval/make_y4m.sh [640:360 | 640:480 | 854:480]      run from the repo root (Projects/sanket); needs ffmpeg
#
# Step 1 (node eval/clip_recordings.mjs) wrote eval/cache/clip-windows.json: where the hands are in each clip.
# Chrome's --use-file-for-fake-video-capture plays a .y4m on a loop as the camera. Each file holds that window with 0.4 s
# of the clip before it and 0.4 s after it (eval/y4m_jobs.mjs), so the loop starts and ends with no hand in the picture;
# a still sign keeps its last steady frame 1.8 s longer, like a learner holding the shape.
# 640x360 is the clips' own 16:9 shape (the hand is not stretched); 640:480 pads it with black bars to 4:3 and the files
# are named <signId>-43.y4m. 25 fps (the clips' own rate), yuv420p. eval/cache/ is ignored by git.
set -e
SIZE="${1:-640:360}"
SUFFIX=""
VF="fps=25,scale=640:360"
if [ "$SIZE" = "640:480" ]; then SUFFIX="-43"; VF="fps=25,scale=640:360,pad=640:480:0:60"; fi
if [ "$SIZE" = "854:480" ]; then SUFFIX="-480p"; VF="fps=25"; fi  # the clips' own size: the hand finder sees what the stills gave it
node eval/y4m_jobs.mjs "$SUFFIX"
while read -r NAME CLIP START CUT HOLD SECS PRE WINDOW; do
  FILTER="$VF"
  if [ "$HOLD" != "0" ]; then FILTER="$VF,tpad=stop_mode=clone:stop_duration=$HOLD"; fi
  ffmpeg -y -v error -ss "$START" -t "$CUT" -i "eval/cache/h264/$CLIP.mp4" -vf "$FILTER" -pix_fmt yuv420p -f yuv4mpegpipe "eval/cache/y4m/$NAME.y4m"
  echo "$NAME seconds=$SECS pre=$PRE window=$WINDOW hold=$HOLD $(du -h "eval/cache/y4m/$NAME.y4m" | cut -f1)"
done < eval/cache/y4m/jobs.txt
