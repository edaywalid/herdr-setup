// Prints today's and tomorrow's calendar events as JSON lines for Herdr's Today panel.
// First run asks macOS for calendar access (System Settings > Privacy & Security > Calendars).
import EventKit
import Foundation

let store = EKEventStore()
let done = DispatchSemaphore(value: 0)
var granted = false
if #available(macOS 14.0, *) {
  store.requestFullAccessToEvents { ok, _ in granted = ok; done.signal() }
} else {
  store.requestAccess(to: .event) { ok, _ in granted = ok; done.signal() }
}
done.wait()
guard granted else { print("{\"error\":\"denied\"}"); exit(2) }
let cal = Calendar.current
let start = cal.startOfDay(for: Date())
let end = cal.date(byAdding: .day, value: 2, to: start)!
let events = store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: nil))
  .sorted { $0.startDate < $1.startDate }
for e in events {
  let o: [String: Any] = [
    "title": e.title ?? "",
    "start": e.startDate.timeIntervalSince1970 * 1000,
    "end": e.endDate.timeIntervalSince1970 * 1000,
    "allDay": e.isAllDay,
    "calendar": e.calendar.title,
    "color": e.calendar.cgColor.flatMap { c -> String? in
      guard let comps = c.converted(to: CGColorSpace(name: CGColorSpace.sRGB)!, intent: .defaultIntent, options: nil)?.components, comps.count >= 3 else { return nil }
      return String(format: "#%02x%02x%02x", Int(comps[0] * 255), Int(comps[1] * 255), Int(comps[2] * 255))
    } ?? "",
    "location": e.location ?? "",
    "url": e.url?.absoluteString ?? "",
  ]
  if let d = try? JSONSerialization.data(withJSONObject: o), let s = String(data: d, encoding: .utf8) { print(s) }
}
