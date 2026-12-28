import Cocoa
// アイコン：息の円と、5音の階段。使い方: swift makeicon.swift icons
func c(_ h: Int) -> NSColor { NSColor(red: CGFloat(h >> 16) / 255, green: CGFloat((h >> 8) & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: 1) }
for px in [180, 192, 512] {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let k = CGFloat(px) / 512
    c(0x2b2029).setFill(); NSRect(x: 0, y: 0, width: px, height: px).fill()
    c(0xf0a7b4).setFill(); NSBezierPath(ovalIn: NSRect(x: 76 * k, y: 76 * k, width: 360 * k, height: 360 * k)).fill()
    c(0x2b2029).setFill()
    for (i, h) in [70, 120, 180, 120, 70].enumerated() {
        let r = NSRect(x: (146 + CGFloat(i) * 47) * k, y: (256 - CGFloat(h) / 2) * k, width: 32 * k, height: CGFloat(h) * k)
        NSBezierPath(roundedRect: r, xRadius: 16 * k, yRadius: 16 * k).fill()
    }
    NSGraphicsContext.current?.flushGraphics()
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(CommandLine.arguments[1])/\(px).png"))
}
