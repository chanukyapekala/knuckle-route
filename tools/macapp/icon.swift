import Cocoa
let n = 1024.0
let img = NSImage(size: NSSize(width: n, height: n)); img.lockFocus()
let r = NSRect(x: 100, y: 100, width: 824, height: 824)
let clip = NSBezierPath(roundedRect: r, xRadius: 185, yRadius: 185); clip.addClip()
NSGradient(colors: [NSColor(red:0.10,green:0.05,blue:0.22,alpha:1), NSColor(red:0.85,green:0.25,blue:0.35,alpha:1), NSColor(red:1,green:0.62,blue:0.25,alpha:1)])!.draw(in: r, angle: -90)
NSColor(red:1,green:0.85,blue:0.35,alpha:1).setFill(); NSBezierPath(ovalIn: NSRect(x:362,y:430,width:300,height:300)).fill()
NSColor(red:0.12,green:0.06,blue:0.18,alpha:1).setFill(); NSBezierPath(rect: NSRect(x:100,y:100,width:824,height:420)).fill()
let road = NSBezierPath(); road.move(to: NSPoint(x:160,y:100)); road.line(to: NSPoint(x:490,y:520)); road.line(to: NSPoint(x:534,y:520)); road.line(to: NSPoint(x:864,y:100)); road.close()
NSColor(white:0.22,alpha:1).setFill(); road.fill()
NSColor(red:1,green:0.85,blue:0.35,alpha:1).setFill()
for (y,h,w) in [(110.0,90.0,34.0),(260,60,22),(370,40,14),(450,25,8)] { NSBezierPath(rect: NSRect(x:512-w/2,y:y,width:w,height:h)).fill() }
let p = NSMutableParagraphStyle(); p.alignment = .center
let a: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: 230, weight: .black), .foregroundColor: NSColor.white, .paragraphStyle: p, .shadow: { let s = NSShadow(); s.shadowColor = NSColor(red:0.12,green:0.06,blue:0.18,alpha:0.9); s.shadowOffset = NSSize(width: 0, height: -10); s.shadowBlurRadius = 18; return s }()]
("KR" as NSString).draw(in: NSRect(x:100,y:640,width:824,height:260), withAttributes: a)
img.unlockFocus()
let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
