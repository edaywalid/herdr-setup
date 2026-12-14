// Herdr hotkeys from any app: ⌃⌥Space opens "New agent", ⌃⌥A shows the agent that needs you. Brings Herdr
// forward and runs the command through `herdr-app do`. Carbon hotkeys need no Accessibility permission.
// Run by launchd: ~/Library/LaunchAgents/com.herdr.hotkeys.plist
import Carbon
import AppKit

let herdrApp = ProcessInfo.processInfo.environment["HOME"]! + "/.local/bin/herdr-app"
let bindings: [(UInt32, UInt32, [String])] = [
  (UInt32(kVK_Space), UInt32(controlKey | optionKey), ["mod.open", "--name", "ask"]),
  (UInt32(kVK_ANSI_A), UInt32(controlKey | optionKey), ["logo-side.needs-you"]),
]

func open(_ command: [String]) {
  NSWorkspace.shared.launchApplication("Herdr")
  let p = Process()
  p.executableURL = URL(fileURLWithPath: herdrApp)
  p.arguments = ["do"] + command
  try? p.run()
}

var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
InstallEventHandler(GetApplicationEventTarget(), { _, event, _ in
  var id = EventHotKeyID()
  GetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil,
                    MemoryLayout<EventHotKeyID>.size, nil, &id)
  let i = Int(id.id)
  if i < bindings.count { open(bindings[i].2) }
  return noErr
}, 1, &spec, nil, nil)

for (i, b) in bindings.enumerated() {
  var ref: EventHotKeyRef?
  let hid = EventHotKeyID(signature: OSType(0x48524452), id: UInt32(i))
  let status = RegisterEventHotKey(b.0, b.1, hid, GetApplicationEventTarget(), 0, &ref)
  if status != noErr { FileHandle.standardError.write("hotkey \(b.2.joined(separator: " ")) taken (\(status))\n".data(using: .utf8)!) }
}
NSApplication.shared.setActivationPolicy(.prohibited)
NSApplication.shared.run()
