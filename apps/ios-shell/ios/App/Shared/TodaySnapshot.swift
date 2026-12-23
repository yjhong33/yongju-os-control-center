import Foundation

/// What the web app's "오늘 지킨 일" card last showed, kept in the App Group so the widget can draw it.
/// The web app writes it through WidgetBridgePlugin; the widget only reads it and queues taps (PendingCheck).
struct TodaySnapshot: Codable, Equatable {
    struct Item: Codable, Equatable, Identifiable, Hashable {
        let id: String
        let label: String
        var done: Bool
        /// Phosphor icon key chosen by the web app (item-icon.tsx), e.g. "drop". Asset "ph-<key>".
        let icon: String
        /// Icon colour family: sky | gold | apricot | violet | sage | honey.
        let hue: String
        /// Days the item counts on: Mon=1 … Sun=64 (lib/personal-os/thirty-days.mjs).
        let weekdays: Int
    }

    struct Challenge: Codable, Equatable, Identifiable {
        let id: String
        let title: String
        let start: String // YYYY-MM-DD, KST
        let end: String
        /// The day `items` belong to.
        let date: String
        /// App path of this challenge's record, opened from the widget's title.
        let href: String
        /// That day's checkable items, in the app's order.
        var items: [Item]
        /// Every item on the list, so a later day can be drawn before the app opens again.
        let schedule: [Item]
    }

    var version = 1
    var updatedAt: Double
    var challenges: [Challenge]
}

/// A tap made on the widget, kept until the web app has saved it with the person's own session.
struct PendingCheck: Codable, Equatable {
    let itemId: String
    let date: String
    var done: Bool
    var at: Double
    var key: String { "\(date):\(itemId)" }
}

enum SharedStore {
    /// Must match the App Group in App.entitlements and TodayWidget.entitlements.
    static let group = "group.dev.yongju.thirtydays"
    private static let snapshotKey = "today.snapshot.v1"
    private static let pendingKey = "today.pending.v1"
    private static var defaults: UserDefaults? { UserDefaults(suiteName: group) }

    static func snapshot() -> TodaySnapshot? {
        guard let data = defaults?.data(forKey: snapshotKey) else { return nil }
        return try? JSONDecoder().decode(TodaySnapshot.self, from: data)
    }

    static func save(_ snapshot: TodaySnapshot) {
        guard let data = try? JSONEncoder().encode(snapshot) else { return }
        defaults?.set(data, forKey: snapshotKey)
    }

    /// Replace one challenge (or add it), keeping the others the app showed earlier.
    static func upsert(_ challenge: TodaySnapshot.Challenge, now: Double) {
        var snapshot = self.snapshot() ?? TodaySnapshot(updatedAt: now, challenges: [])
        if let index = snapshot.challenges.firstIndex(where: { $0.id == challenge.id }) {
            snapshot.challenges[index] = challenge
        } else {
            snapshot.challenges.append(challenge)
        }
        snapshot.updatedAt = now
        save(snapshot)
    }

    /// Keep only the challenges running today, in the app's order.
    static func order(_ ids: [String]) {
        guard var snapshot = self.snapshot() else { return }
        snapshot.challenges = ids.compactMap { id in snapshot.challenges.first { $0.id == id } }
        save(snapshot)
    }

    static func pending() -> [PendingCheck] {
        guard let data = defaults?.data(forKey: pendingKey) else { return [] }
        return (try? JSONDecoder().decode([PendingCheck].self, from: data)) ?? []
    }

    private static func savePending(_ list: [PendingCheck]) {
        guard let data = try? JSONEncoder().encode(list) else { return }
        defaults?.set(data, forKey: pendingKey)
    }

    /// The latest wanted state per item and day; a tap back to the saved state still goes through the app.
    static func queue(itemId: String, date: String, done: Bool, now: Double) {
        var list = pending().filter { !($0.itemId == itemId && $0.date == date) }
        list.append(PendingCheck(itemId: itemId, date: date, done: done, at: now))
        savePending(list)
    }

    /// Forget taps the app has saved. A tap made after the app read the queue (`at` is newer) stays.
    static func ack(_ saved: [PendingCheck]) {
        let list = pending().filter { entry in
            !saved.contains { $0.key == entry.key && $0.at >= entry.at }
        }
        savePending(list)
    }
}

/// Days as the server counts them: Korea time, "YYYY-MM-DD".
enum KoreaDay {
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Seoul")!
        return calendar
    }

    static func string(_ date: Date) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    static func date(_ day: String) -> Date? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }

    /// Mon=1 … Sun=64, as `weekdays` counts.
    static func bit(_ day: String) -> Int {
        guard let date = date(day) else { return 0 }
        let weekday = calendar.component(.weekday, from: date) // Sun=1 … Sat=7
        return 1 << ((weekday + 5) % 7)
    }

    static func number(of day: String, from start: String) -> Int {
        guard let a = date(start), let b = date(day) else { return 0 }
        return (calendar.dateComponents([.day], from: a, to: b).day ?? 0) + 1
    }

    static func nextMidnight(after date: Date) -> Date {
        calendar.nextDate(after: date, matching: DateComponents(hour: 0, minute: 0, second: 5), matchingPolicy: .nextTime) ?? date.addingTimeInterval(86_400)
    }
}

/// One challenge as the widget draws it on a given day.
struct DayCard: Equatable {
    enum State: Equatable { case items, rest, ended, notStarted }
    let challenge: TodaySnapshot.Challenge
    let date: String
    let items: [TodaySnapshot.Item]
    let state: State
    var done: Int { items.filter(\.done).count }
    var dayNumber: Int { KoreaDay.number(of: date, from: challenge.start) }
    var totalDays: Int { KoreaDay.number(of: challenge.end, from: challenge.start) }

    /// The saved day, or a later one rebuilt from the list (nothing checked yet), with widget taps laid over it.
    static func make(_ challenge: TodaySnapshot.Challenge, on date: String, pending: [PendingCheck]) -> DayCard {
        if date > challenge.end { return DayCard(challenge: challenge, date: date, items: [], state: .ended) }
        if date < challenge.start { return DayCard(challenge: challenge, date: date, items: [], state: .notStarted) }
        var items: [TodaySnapshot.Item]
        if date == challenge.date {
            items = challenge.items
        } else if date > challenge.date {
            let bit = KoreaDay.bit(date)
            items = challenge.schedule.filter { $0.weekdays & bit != 0 }.map { var item = $0; item.done = false; return item }
        } else {
            items = challenge.items // the device clock is behind the saved day: show what was saved
        }
        for check in pending where check.date == date {
            if let index = items.firstIndex(where: { $0.id == check.itemId }) { items[index].done = check.done }
        }
        return DayCard(challenge: challenge, date: date, items: items, state: items.isEmpty ? .rest : .items)
    }
}
