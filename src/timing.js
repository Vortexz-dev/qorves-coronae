// A queued animation callback can predate the user gesture that resumed the game.
export function elapsedSeconds(frameTimestamp,resumeTimestamp){
  return Math.max(0,frameTimestamp-resumeTimestamp)/1000;
}
