// cutout <in> <out.png>: lifts the main subject off its background (Apple Vision, offline) and trims it.
import Foundation
import Vision
import CoreImage
import AppKit

let a = CommandLine.arguments
guard a.count == 3, let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else {
  FileHandle.standardError.write("cannot read image\n".data(using: .utf8)!); exit(2)
}
let handler = VNImageRequestHandler(ciImage: src)
let req = VNGenerateForegroundInstanceMaskRequest()
do {
  try handler.perform([req])
  guard let r = req.results?.first, !r.allInstances.isEmpty else {
    FileHandle.standardError.write("no subject found\n".data(using: .utf8)!); exit(3)
  }
  let buf = try r.generateMaskedImage(ofInstances: r.allInstances, from: handler, croppedToInstancesExtent: true)
  let out = CIImage(cvPixelBuffer: buf)
  try CIContext().writePNGRepresentation(of: out, to: URL(fileURLWithPath: a[2]), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
} catch {
  FileHandle.standardError.write("\(error.localizedDescription)\n".data(using: .utf8)!); exit(4)
}
