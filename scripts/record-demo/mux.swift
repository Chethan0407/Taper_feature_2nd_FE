// Put an audio track under the demo video without re-encoding the picture.
//   swift scripts/record-demo/mux.swift <video.mp4> <audio.m4a> <out.mp4>
import AVFoundation

let a = CommandLine.arguments
guard a.count == 4 else { print("usage: mux.swift <video.mp4> <audio.m4a> <out.mp4>"); exit(1) }
let video = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let audio = AVURLAsset(url: URL(fileURLWithPath: a[2]))
let out = URL(fileURLWithPath: a[3])

let comp = AVMutableComposition()
let vSrc = video.tracks(withMediaType: .video).first!
let range = CMTimeRange(start: .zero, duration: video.duration)
let v = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)!
try v.insertTimeRange(range, of: vSrc, at: .zero)
if let aSrc = audio.tracks(withMediaType: .audio).first {
  let t = comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid)!
  let aRange = CMTimeRange(start: .zero, duration: CMTimeMinimum(audio.duration, video.duration))
  try t.insertTimeRange(aRange, of: aSrc, at: .zero)
}
try? FileManager.default.removeItem(at: out)
let ex = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetPassthrough)!
ex.outputURL = out
ex.outputFileType = .mp4
ex.shouldOptimizeForNetworkUse = true  // moov atom up front: starts playing before fully downloaded
let done = DispatchSemaphore(value: 0)
ex.exportAsynchronously { done.signal() }
done.wait()
guard ex.status == .completed else { print("export failed:", ex.error as Any); exit(1) }
print("wrote \(out.path)")
