import WidgetKit
import SwiftUI
import AppIntents

@main
struct TodayWidgetBundle: WidgetBundle {
    var body: some Widget { TodayWidget() }
}

/// Home Screen copy of Home's "오늘 지킨 일" card: the same cells, colours and icons, checkable in place.
struct TodayWidget: Widget {
    let kind = "TodayCard"

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: kind, intent: CardConfiguration.self, provider: Provider()) { entry in
            TodayCardView(entry: entry)
        }
        .configurationDisplayName("오늘 지킨 일")
        .description("오늘 습관을 홈 화면에서 체크해요.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular])
        .contentMarginsDisabled()
    }
}

// MARK: - Which challenge (Edit Widget), when several run at once

struct ChallengeEntity: AppEntity {
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "챌린지"
    static var defaultQuery = ChallengeQuery()
    let id: String
    let title: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(title)") }
}

struct ChallengeQuery: EntityQuery {
    private func all() -> [ChallengeEntity] {
        (SharedStore.snapshot()?.challenges ?? []).map { ChallengeEntity(id: $0.id, title: $0.title) }
    }
    func entities(for identifiers: [ChallengeEntity.ID]) async throws -> [ChallengeEntity] {
        all().filter { identifiers.contains($0.id) }
    }
    func suggestedEntities() async throws -> [ChallengeEntity] { all() }
    func defaultResult() async -> ChallengeEntity? { all().first }
}

struct CardConfiguration: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "오늘 지킨 일"
    static var description = IntentDescription("홈 화면에 보여 줄 챌린지를 골라요.")
    @Parameter(title: "챌린지") var challenge: ChallengeEntity?
}

// MARK: - Timeline: now, then each Korean midnight (a new day starts unchecked)

struct CardEntry: TimelineEntry {
    let date: Date
    let card: DayCard?
    /// False until the app has saved a day at least once.
    let hasData: Bool
    /// Widget taps the app has not saved yet.
    let unsaved: Bool
}

struct Provider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> CardEntry { .sample }

    func snapshot(for configuration: CardConfiguration, in context: Context) async -> CardEntry {
        let entry = entry(at: Date(), configuration)
        return context.isPreview && !entry.hasData ? .sample : entry
    }

    func timeline(for configuration: CardConfiguration, in context: Context) async -> Timeline<CardEntry> {
        let now = Date()
        let first = KoreaDay.nextMidnight(after: now)
        let second = KoreaDay.nextMidnight(after: first)
        return Timeline(entries: [now, first, second].map { entry(at: $0, configuration) }, policy: .after(second))
    }

    private func entry(at date: Date, _ configuration: CardConfiguration) -> CardEntry {
        guard let snapshot = SharedStore.snapshot(), !snapshot.challenges.isEmpty else {
            return CardEntry(date: date, card: nil, hasData: false, unsaved: false)
        }
        let chosen = configuration.challenge.flatMap { pick in snapshot.challenges.first { $0.id == pick.id } } ?? snapshot.challenges[0]
        let pending = SharedStore.pending()
        let card = DayCard.make(chosen, on: KoreaDay.string(date), pending: pending)
        return CardEntry(date: date, card: card, hasData: true, unsaved: !pending.isEmpty)
    }
}

extension CardEntry {
    /// Widget gallery and first placement before the app has run.
    static var sample: CardEntry {
        let today = KoreaDay.string(Date())
        let rows: [(String, String, String, Bool)] = [
            ("06:50 기상", "alarm", "gold", true), ("기상 직후 물", "drop", "sky", true), ("운동", "barbell", "apricot", false),
            ("손톱 물어뜯지 않기", "hand", "sage", false), ("퇴근 후 바로 눕지 않기", "bed", "violet", false), ("일일회고", "note", "honey", false)
        ]
        let items = rows.enumerated().map { index, row in
            TodaySnapshot.Item(id: "sample-\(index)", label: row.0, done: row.3, icon: row.1, hue: row.2, weekdays: 127)
        }
        let start = KoreaDay.string(Date().addingTimeInterval(-6 * 86_400))
        let end = KoreaDay.string(Date().addingTimeInterval(23 * 86_400))
        let challenge = TodaySnapshot.Challenge(id: "sample", title: "Daily project", start: start, end: end, date: today, href: "/", items: items, schedule: items)
        return CardEntry(date: Date(), card: DayCard.make(challenge, on: today, pending: []), hasData: true, unsaved: false)
    }
}
