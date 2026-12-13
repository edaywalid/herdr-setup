// Prints Herdr's main window frame in screen points (x y width height, top-left origin).
// Window bounds need no Screen Recording permission.
import CoreGraphics
import Foundation
let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
let best = list.filter { ($0[kCGWindowOwnerName as String] as? String) == "Herdr" && ($0[kCGWindowLayer as String] as? Int) == 0 }
  .compactMap { w -> CGRect? in
    guard let b = w[kCGWindowBounds as String] as? [String: Any] else { return nil }
    return CGRect(dictionaryRepresentation: b as CFDictionary)
  }
  .max { $0.width * $0.height < $1.width * $1.height }
guard let r = best else { exit(1) }
print(Int(r.origin.x), Int(r.origin.y), Int(r.width), Int(r.height))
