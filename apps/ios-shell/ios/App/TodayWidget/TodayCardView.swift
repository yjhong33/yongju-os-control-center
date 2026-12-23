import WidgetKit
import SwiftUI

/// Colours of Home's card in the app (dark theme, theme-ios.css), measured from the running page.
enum Palette {
    static let card = Color(hex: 0x1B2A30)       // .v2-home-todo-card
    static let cell = Color(hex: 0x283C44)       // --v2-todo-cell
    static let doneCell = Color(hex: 0xB3A8E8, opacity: 0.17) // --hue-mint-bg
    static let ring = Color(hex: 0x4B636A)       // empty check circle
    static let text = Color(hex: 0xF0F4F3)       // --v2-text
    static let text2 = Color(hex: 0xCAD8D8)      // --v2-text-2
    static let text3 = Color(hex: 0x9BAFB4)      // --v2-text-3
    static let pill = Color(hex: 0x283A41)       // count pill and bar track
    static let check = Color(hex: 0x99CBB7)      // --hue-mint-fill
    static let onCheck = Color(hex: 0x112E2A)    // --v2-on-check
    static let doneIcon = Color(hex: 0xC2B8F2)   // --hue-mint
    static let bar = LinearGradient(stops: [
        .init(color: Color(hex: 0x9D90E0), location: 0),
        .init(color: Color(hex: 0xC9A0CF), location: 0.6),
        .init(color: Color(hex: 0xF2B07E), location: 1)
    ], startPoint: .leading, endPoint: .trailing)
    /// The folded corner of a checked cell.
    static let fold = LinearGradient(stops: [
        .init(color: Color(hex: 0x8AB8A5, opacity: 0.83), location: 0),
        .init(color: Color(hex: 0xD1E8DE), location: 0.7)
    ], startPoint: .bottomLeading, endPoint: .topTrailing)

    static func hue(_ name: String) -> Color {
        switch name {
        case "sky": Color(hex: 0x8DB7F0)
        case "gold": Color(hex: 0xF0C46A)
        case "apricot": Color(hex: 0xF29E78)
        case "sage": Color(hex: 0x8FD0A8)
        case "honey": Color(hex: 0xE6C08A)
        default: Color(hex: 0xB9AAF5) // violet
        }
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255, opacity: opacity)
    }
}

/// A Phosphor duotone icon from Icons.xcassets, drawn in one colour like the app's.
struct PhIcon: View {
    let key: String
    let size: CGFloat
    var body: some View {
        Image(IconNames.all.contains(key) ? "ph-\(key)" : "ph-sparkle")
            .resizable()
            .renderingMode(.template)
            .scaledToFit()
            .frame(width: size, height: size)
    }
}

/// The app's cell: rounded corners, the top-right one cut off when the item is checked.
struct CellShape: Shape {
    var radius: CGFloat = 11
    var cut: CGFloat = 0
    func path(in r: CGRect) -> Path {
        let rr = min(radius, r.height / 2)
        var p = Path()
        p.move(to: CGPoint(x: r.minX + rr, y: r.minY))
        if cut > 0 {
            p.addLine(to: CGPoint(x: r.maxX - cut, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX, y: r.minY + cut))
        } else {
            p.addLine(to: CGPoint(x: r.maxX - rr, y: r.minY))
            p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.minY + rr), radius: rr)
        }
        p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - rr))
        p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.maxY), tangent2End: CGPoint(x: r.maxX - rr, y: r.maxY), radius: rr)
        p.addLine(to: CGPoint(x: r.minX + rr, y: r.maxY))
        p.addArc(tangent1End: CGPoint(x: r.minX, y: r.maxY), tangent2End: CGPoint(x: r.minX, y: r.maxY - rr), radius: rr)
        p.addLine(to: CGPoint(x: r.minX, y: r.minY + rr))
        p.addArc(tangent1End: CGPoint(x: r.minX, y: r.minY), tangent2End: CGPoint(x: r.minX + rr, y: r.minY), radius: rr)
        p.closeSubpath()
        return p
    }
}

/// The folded-over flap in the cut corner (lower-left half of its square).
struct Flap: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX, y: r.minY))
        p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
        p.closeSubpath()
        return p
    }
}

struct CheckCircle: View {
    let done: Bool
    let size: CGFloat
    var body: some View {
        ZStack {
            if done {
                Circle().fill(Palette.check).widgetAccentable()
                PhIcon(key: "check", size: size * 0.69).foregroundStyle(Palette.onCheck)
            } else {
                Circle().strokeBorder(Palette.ring, lineWidth: 1)
            }
        }
        .frame(width: size, height: size)
    }
}

struct Metrics {
    /// Cell height where there is room; cells shrink toward `minCell` on smaller iPhones.
    let cell: CGFloat
    let minCell: CGFloat
    let font: CGFloat
    let circle: CGFloat
    let icon: CGFloat
    let cut: CGFloat
}

/// One habit, as on Home: circle, coloured icon, name. Tapping it checks or unchecks it.
struct HabitCell: View {
    let item: TodaySnapshot.Item
    let date: String
    let m: Metrics
    var body: some View {
        Button(intent: ToggleHabitIntent(itemId: item.id, date: date, done: !item.done)) {
            HStack(spacing: 7) {
                CheckCircle(done: item.done, size: m.circle)
                PhIcon(key: item.icon, size: m.icon)
                    .foregroundStyle(item.done ? Palette.doneIcon : Palette.hue(item.hue))
                    .opacity(item.done ? 0.75 : 1)
                Text(item.label)
                    .font(.system(size: m.font))
                    .tracking(-0.15)
                    .lineLimit(1)
                    .strikethrough(item.done, color: Palette.text3.opacity(0.6))
                    .foregroundStyle(item.done ? Palette.text2 : Palette.text)
                Spacer(minLength: 0)
            }
            .padding(.leading, 9)
            .padding(.trailing, 6)
            .frame(maxWidth: .infinity, minHeight: m.minCell, maxHeight: m.cell)
            .background(CellShape(cut: item.done ? m.cut : 0).fill(item.done ? Palette.doneCell : Palette.cell))
            .overlay(alignment: .topTrailing) {
                if item.done { Flap().fill(Palette.fold).frame(width: m.cut, height: m.cut) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(item.label)
        .accessibilityValue(item.done ? "완료" : "안 함")
    }
}

/// Small widget: icons only, as the app's icons already name the habits.
struct HabitTile: View {
    let item: TodaySnapshot.Item
    let date: String
    let icon: CGFloat
    var body: some View {
        Button(intent: ToggleHabitIntent(itemId: item.id, date: date, done: !item.done)) {
            ZStack(alignment: .bottomTrailing) {
                CellShape(radius: 10, cut: item.done ? 10 : 0).fill(item.done ? Palette.doneCell : Palette.cell)
                PhIcon(key: item.icon, size: icon)
                    .foregroundStyle(item.done ? Palette.doneIcon : Palette.hue(item.hue))
                    .opacity(item.done ? 0.75 : 1)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                if item.done { CheckCircle(done: true, size: 11).padding(3) }
            }
            .overlay(alignment: .topTrailing) {
                if item.done { Flap().fill(Palette.fold).frame(width: 10, height: 10) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(item.label)
        .accessibilityValue(item.done ? "완료" : "안 함")
    }
}

struct CountPill: View {
    let done: Int
    let total: Int
    let unsaved: Bool
    var body: some View {
        HStack(spacing: 0) {
            Text("\(done)").fontWeight(.bold).foregroundStyle(Palette.text)
            Text("/\(total)").foregroundStyle(Palette.text2)
            if unsaved {
                // Taps waiting for the app to save them.
                Circle().fill(Palette.text3).frame(width: 4, height: 4).padding(.leading, 4)
                    .accessibilityLabel("앱을 열면 저장돼요")
            }
        }
        .font(.system(size: 11.5, weight: .semibold))
        .monospacedDigit()
        .padding(.horizontal, 7)
        .frame(height: 21)
        .background(Capsule().fill(Palette.pill))
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(total)개 중 \(done)개 완료")
    }
}

struct ProgressBar: View {
    let value: Double
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                RoundedRectangle(cornerRadius: 2).fill(Palette.pill)
                RoundedRectangle(cornerRadius: 2).fill(Palette.bar)
                    .frame(width: max(0, min(1, value)) * g.size.width)
                    .widgetAccentable()
            }
        }
        .frame(height: 3)
        .accessibilityHidden(true)
    }
}

struct Header: View {
    let card: DayCard?
    let unsaved: Bool
    var titleSize: CGFloat = 15
    /// The small widget has no room for the list glyph next to the count.
    var glyph = true
    var body: some View {
        HStack(spacing: 6) {
            if glyph { PhIcon(key: "list-checks", size: 16).foregroundStyle(Palette.text2) }
            Text("오늘 지킨 일")
                .font(.system(size: titleSize, weight: .bold))
                .tracking(-0.225)
                .foregroundStyle(Palette.text)
                .lineLimit(1)
                .layoutPriority(1)
            if let card, card.state == .items { CountPill(done: card.done, total: card.items.count, unsaved: unsaved) }
            Spacer(minLength: 0)
        }
        .frame(height: 22)
    }
}

struct TodayCardView: View {
    let entry: CardEntry
    @Environment(\.widgetFamily) private var family

    private var link: URL? {
        let path = entry.card?.challenge.href ?? "/"
        var c = URLComponents()
        c.scheme = "thirtydays"
        c.host = "open"
        c.queryItems = [URLQueryItem(name: "path", value: path)]
        return c.url
    }

    var body: some View {
        content
            .widgetURL(link)
            .containerBackground(for: .widget) {
                // The Lock Screen draws its own material behind accessory widgets.
                if family == .accessoryCircular || family == .accessoryRectangular { Color.clear } else { Palette.card }
            }
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular: circular
        case .accessoryRectangular: rectangular
        case .systemSmall: small
        case .systemLarge: large
        default: medium
        }
    }

    // MARK: Home Screen

    private var small: some View {
        VStack(alignment: .leading, spacing: 8) {
            Header(card: entry.card, unsaved: entry.unsaved, titleSize: 13, glyph: false)
            if let card = entry.card, card.state == .items {
                ProgressBar(value: Double(card.done) / Double(card.items.count))
                let cols = card.items.count <= 6 ? 3 : 4
                let shown = Array(card.items.prefix(12))
                Grid(horizontalSpacing: 6, verticalSpacing: 6) {
                    ForEach(0..<Int(ceil(Double(shown.count) / Double(cols))), id: \.self) { row in
                        GridRow {
                            ForEach(0..<cols, id: \.self) { col in
                                let i = row * cols + col
                                if i < shown.count {
                                    HabitTile(item: shown[i], date: card.date, icon: cols == 3 ? 19 : 15)
                                } else {
                                    Color.clear
                                }
                            }
                        }
                    }
                }
                .frame(maxHeight: .infinity)
            } else {
                status
            }
        }
        .padding(14)
    }

    private var medium: some View {
        VStack(alignment: .leading, spacing: 6) {
            Header(card: entry.card, unsaved: entry.unsaved)
            if let card = entry.card, card.state == .items {
                ProgressBar(value: Double(card.done) / Double(card.items.count))
                    .padding(.trailing, 2)
                cells(Array(card.items.prefix(6)), date: card.date,
                      m: Metrics(cell: 29, minCell: 25, font: 13, circle: 15, icon: 14, cut: 12), spacing: 4)
                Spacer(minLength: 0)
            } else {
                status
            }
        }
        .padding(EdgeInsets(top: 12, leading: 14, bottom: 10, trailing: 12))
    }

    private var large: some View {
        VStack(alignment: .leading, spacing: 8) {
            Header(card: entry.card, unsaved: entry.unsaved)
            if let card = entry.card, card.state == .items {
                Text("\(card.challenge.title) · \(card.dayNumber)일째 / \(card.totalDays)일")
                    .font(.system(size: 12))
                    .foregroundStyle(Palette.text3)
                    .lineLimit(1)
                ProgressBar(value: Double(card.done) / Double(card.items.count))
                    .padding(.trailing, 2)
                    .padding(.top, 2)
                cells(Array(card.items.prefix(12)), date: card.date,
                      m: Metrics(cell: 38, minCell: 30, font: 14, circle: 16, icon: 15, cut: 15), spacing: 5)
                Spacer(minLength: 0)
            } else {
                status
            }
        }
        .padding(EdgeInsets(top: 14, leading: 14, bottom: 12, trailing: 12))
    }

    /// Two columns, filled row by row, as on Home.
    private func cells(_ items: [TodaySnapshot.Item], date: String, m: Metrics, spacing: CGFloat) -> some View {
        Grid(horizontalSpacing: 5, verticalSpacing: spacing) {
            ForEach(0..<Int(ceil(Double(items.count) / 2)), id: \.self) { row in
                GridRow {
                    HabitCell(item: items[row * 2], date: date, m: m)
                    if row * 2 + 1 < items.count {
                        HabitCell(item: items[row * 2 + 1], date: date, m: m)
                    } else {
                        Color.clear.frame(maxWidth: .infinity, minHeight: m.minCell, maxHeight: m.cell)
                    }
                }
            }
        }
    }

    /// No list to check: not loaded yet, a day off, or the challenge is over.
    @ViewBuilder private var status: some View {
        VStack(spacing: 10) {
            Spacer(minLength: 0)
            switch entry.card?.state {
            case .rest?:
                PhIcon(key: "moon", size: 22).foregroundStyle(Palette.hue("violet"))
                Text("오늘은 쉬는 날").font(.system(size: 13)).foregroundStyle(Palette.text2)
            case .ended?:
                PhIcon(key: "target", size: 22).foregroundStyle(Palette.hue("gold"))
                Text("챌린지를 마쳤어요").font(.system(size: 13)).foregroundStyle(Palette.text2)
            case .notStarted?:
                PhIcon(key: "sun", size: 22).foregroundStyle(Palette.hue("gold"))
                Text("곧 시작해요").font(.system(size: 13)).foregroundStyle(Palette.text2)
            default:
                Text("앱 열기")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(Palette.text)
                    .padding(.horizontal, 14)
                    .frame(height: 32)
                    .background(Capsule().fill(Palette.cell))
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: Lock Screen

    private var circular: some View {
        let card = entry.card
        let total = max(1, card?.items.count ?? 0)
        return Gauge(value: Double(card?.done ?? 0), in: 0...Double(total)) {
            PhIcon(key: "list-checks", size: 12)
        } currentValueLabel: {
            Text("\(card?.done ?? 0)").monospacedDigit()
        }
        .gaugeStyle(.accessoryCircularCapacity)
    }

    private var rectangular: some View {
        let card = entry.card
        let next = card?.items.first { !$0.done }
        return VStack(alignment: .leading, spacing: 2) {
            HStack {
                Text("오늘 지킨 일").font(.system(size: 13, weight: .semibold))
                Spacer(minLength: 4)
                if let card, card.state == .items { Text("\(card.done)/\(card.items.count)").monospacedDigit() }
            }
            if let card, card.state == .items {
                ProgressView(value: Double(card.done), total: Double(card.items.count))
                Text(next?.label ?? "모두 지켰어요").font(.system(size: 12)).lineLimit(1)
            }
        }
    }
}
