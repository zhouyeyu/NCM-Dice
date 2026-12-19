import AppKit

// All coordinates use a 1024 × 1024 artboard, y growing upwards.
func drawMark(_ g: CGContext) {
  let space = CGColorSpaceCreateDeviceRGB()
  func color(_ r: CGFloat, _ green: CGFloat, _ b: CGFloat, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: space, components: [r, green, b, alpha])!
  }
  let base = CGPath(
    roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824),
    cornerWidth: 184, cornerHeight: 184, transform: nil)
  g.saveGState()
  g.setShadow(offset: CGSize(width: 0, height: -14), blur: 28, color: color(0.22, 0.02, 0.1, 0.25))
  g.addPath(base)
  g.fillPath()
  g.restoreGState()
  g.addPath(base)
  g.clip()
  let gradient = CGGradient(
    colorsSpace: space,
    colors: [color(1, 0.42, 0.23), color(0.99, 0.17, 0.33), color(0.64, 0.04, 0.43)] as CFArray,
    locations: [0, 0.52, 1])!
  g.drawLinearGradient(
    gradient, start: CGPoint(x: 250, y: 924), end: CGPoint(x: 800, y: 100),
    options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
  g.setStrokeColor(color(1, 1, 1, 0.26))
  g.addPath(base)
  g.setLineWidth(9)
  g.strokePath()
  // A tilted five-pip die with a raised porcelain face.
  g.translateBy(x: 512, y: 512)
  g.rotate(by: -0.20)
  let face = CGPath(
    roundedRect: CGRect(x: -242, y: -242, width: 484, height: 484),
    cornerWidth: 104, cornerHeight: 104, transform: nil)
  g.saveGState()
  g.setShadow(offset: CGSize(width: 1, height: -20), blur: 29, color: color(0.37, 0, 0.13, 0.38))
  g.translateBy(x: 0, y: -24)
  g.setFillColor(color(0.98, 0.67, 0.67))
  g.addPath(face)
  g.fillPath()
  g.restoreGState()
  g.addPath(face)
  g.clip()
  let ivory = CGGradient(
    colorsSpace: space,
    colors: [color(1, 1, 1), color(1, 0.93, 0.91)] as CFArray, locations: [0, 1])!
  g.drawLinearGradient(
    ivory, start: CGPoint(x: -150, y: 220), end: CGPoint(x: 150, y: -220),
    options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
  let pips = CGMutablePath()
  for (x, y) in [(-126, 126), (126, 126), (0, 0), (-126, -126), (126, -126)] {
    pips.addEllipse(in: CGRect(x: x - 49, y: y - 49, width: 98, height: 98))
  }
  g.addPath(pips)
  g.clip()
  g.drawLinearGradient(
    gradient, start: CGPoint(x: -120, y: 260), end: CGPoint(x: 140, y: -260),
    options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
}
let directory = CommandLine.arguments[1]
for size in [16, 32, 128, 256, 512] {
  for scale in [1, 2] {
    let n = size * scale
    let g = CGContext(
      data: nil, width: n, height: n, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    g.scaleBy(x: CGFloat(n) / 1024, y: CGFloat(n) / 1024)
    drawMark(g)
    let image = NSBitmapImageRep(cgImage: g.makeImage()!)
    let suffix = scale == 1 ? "" : "@2x"
    try image.representation(using: .png, properties: [:])!.write(
      to: URL(
        fileURLWithPath:
          "\(directory)/icon_\(size)x\(size)\(suffix).png"))
  }
}
