import AppIntents
import WidgetKit

/// A tap on a widget cell. The new state is drawn at once and kept in the App Group;
/// the app saves it to the server with the person's own session the next time it opens.
struct ToggleHabitIntent: AppIntent {
    static var title: LocalizedStringResource = "습관 체크"
    static var isDiscoverable = false

    @Parameter(title: "항목") var itemId: String
    @Parameter(title: "날짜") var date: String
    @Parameter(title: "완료") var done: Bool

    init() {}

    init(itemId: String, date: String, done: Bool) {
        self.itemId = itemId
        self.date = date
        self.done = done
    }

    func perform() async throws -> some IntentResult {
        SharedStore.queue(itemId: itemId, date: date, done: done, now: Date().timeIntervalSince1970 * 1000)
        return .result()
    }
}
