// Windows Global System Media Transport Controls, queried only on demand.
export function mediaScript(position) {
  const seek = Number.isFinite(position) && position >= 0 && position < 604800;
  return `
 Add-Type -AssemblyName System.Runtime.WindowsRuntime
 $managerType=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
 $propsType=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
 $method=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 } | Select-Object -First 1
 function Wait-MediaResult($op,$type) {
   $task=$method.MakeGenericMethod($type).Invoke($null,@($op))
   $task.GetAwaiter().GetResult()
 }
 $manager=Wait-MediaResult ($managerType::RequestAsync()) $managerType
 $session=$manager.GetCurrentSession()
 if(!$session){throw 'No active media session'}
 ${seek ? "if(!(Wait-MediaResult ($session.TryChangePlaybackPositionAsync([long]" + Math.round(position * 1e7) + ')) ([bool]))){throw "Seek unavailable"}' : ""}
 $props=Wait-MediaResult ($session.TryGetMediaPropertiesAsync()) $propsType
 $t=$session.GetTimelineProperties()
 @{title=$props.Title;artist=$props.Artist;max=$t.EndTime.TotalSeconds;pos=$t.Position.TotalSeconds;playing=($session.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing')} | ConvertTo-Json -Compress
 `;
}
