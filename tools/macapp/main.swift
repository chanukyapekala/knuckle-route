import Cocoa
import WebKit
class D: NSObject, NSApplicationDelegate, NSWindowDelegate {
  var w: NSWindow!
  func applicationDidFinishLaunching(_ n: Notification) {
    let c = WKWebViewConfiguration()
    c.mediaTypesRequiringUserActionForPlayback = []
    let v = WKWebView(frame: .zero, configuration: c)
    w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 720),
      styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    w.title = "Knuckle Route"; w.contentView = v; w.center(); w.delegate = self
    w.setFrameAutosaveName("main"); w.makeKeyAndOrderFront(nil)
    let u = Bundle.main.url(forResource: "knuckle-route", withExtension: "html")!
    v.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
    w.makeFirstResponder(v)
    let m = NSMenu(), i = NSMenuItem(); m.addItem(i)
    let s = NSMenu(); s.addItem(withTitle: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
    s.addItem(withTitle: "Quit Knuckle Route", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    i.submenu = s; NSApp.mainMenu = m
    NSApp.activate(ignoringOtherApps: true)
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }
}
let a = NSApplication.shared; let d = D(); a.delegate = d; a.setActivationPolicy(.regular); a.run()
