// Turn Chrome screencast frames into an H.264 MP4 using macOS AVFoundation (no ffmpeg needed).
//   swift scripts/record-demo/encode.swift <framesDir> <out.mp4> [fps=25] [bitrate=1500000]
// framesDir/frames.txt: one line per frame, "<seconds> <file.jpg>", in time order.
// Screencast frames only arrive when the page changes, so each frame is held until the next.
import AVFoundation
import CoreGraphics
import Foundation
import ImageIO

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: encode.swift <framesDir> <out.mp4> [fps] [bitrate]"); exit(1) }
let dir = URL(fileURLWithPath: args[1])
let out = URL(fileURLWithPath: args[2])
let fps = args.count > 3 ? Int32(args[3])! : 25
let bitrate = args.count > 4 ? Int(args[4])! : 1_500_000

let lines = try String(contentsOf: dir.appendingPathComponent("frames.txt"), encoding: .utf8)
  .split(separator: "\n").map { $0.split(separator: " ", maxSplits: 1) }
let frames: [(Double, URL)] = lines.compactMap { p in
  guard p.count == 2, let t = Double(p[0]) else { return nil }
  return (t, dir.appendingPathComponent(String(p[1])))
}
guard let first = frames.first, let last = frames.last else { print("no frames"); exit(1) }

func load(_ url: URL) -> CGImage {
  let src = CGImageSourceCreateWithURL(url as CFURL, nil)!
  return CGImageSourceCreateImageAtIndex(src, 0, nil)!
}
let probe = load(first.1)
let W = probe.width - probe.width % 2, H = probe.height - probe.height % 2

try? FileManager.default.removeItem(at: out)
let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: bitrate, AVVideoMaxKeyFrameIntervalKey: Int(fps) * 4,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
  ],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
  kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H,
])
writer.add(input)
writer.startWriting()
writer.startSession(atSourceTime: .zero)

func buffer(_ img: CGImage) -> CVPixelBuffer {
  var pb: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
  let b = pb!
  CVPixelBufferLockBaseAddress(b, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(b), width: W, height: H, bitsPerComponent: 8,
                      bytesPerRow: CVPixelBufferGetBytesPerRow(b), space: CGColorSpaceCreateDeviceRGB(),
                      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
  CVPixelBufferUnlockBaseAddress(b, [])
  return b
}

let duration = last.0 - first.0 + 1.0
let total = Int(duration * Double(fps))
var idx = 0
var current: (Int, CVPixelBuffer)? = nil
for n in 0..<total {
  let t = first.0 + Double(n) / Double(fps)
  while idx + 1 < frames.count && frames[idx + 1].0 <= t { idx += 1 }
  if current?.0 != idx { current = (idx, buffer(load(frames[idx].1))) }
  while !input.isReadyForMoreMediaData { usleep(2000) }
  adaptor.append(current!.1, withPresentationTime: CMTime(value: CMTimeValue(n), timescale: fps))
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
if writer.status != .completed { print("failed:", writer.error as Any); exit(1) }
print("wrote \(out.path): \(W)x\(H), \(String(format: "%.1f", duration))s, \(frames.count) source frames")
