import Foundation
import Capacitor
import WidgetKit

/// The web app's way to the Home Screen widget (window.Capacitor, plugin "WidgetBridge").
/// publish: one challenge's day as the 오늘 지킨 일 card shows it · order: the challenges running today
/// pending: taps made on the widget · ack: taps the web app has saved with the person's session.
/// No session, cookie or token passes through here: the widget never talks to the server.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "publish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "order", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ack", returnType: CAPPluginReturnPromise)
    ]

    private var now: Double { Date().timeIntervalSince1970 * 1000 }

    @objc func publish(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), json.utf8.count < 64_000, let data = json.data(using: .utf8),
              let challenge = try? JSONDecoder().decode(TodaySnapshot.Challenge.self, from: data) else {
            call.reject("bad snapshot")
            return
        }
        SharedStore.upsert(challenge, now: now)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func order(_ call: CAPPluginCall) {
        let ids = (call.getArray("ids") ?? []).compactMap { $0 as? String }
        SharedStore.order(ids)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func pending(_ call: CAPPluginCall) {
        let data = (try? JSONEncoder().encode(SharedStore.pending())) ?? Data("[]".utf8)
        call.resolve(["json": String(decoding: data, as: UTF8.self)])
    }

    @objc func ack(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8),
              let saved = try? JSONDecoder().decode([PendingCheck].self, from: data) else {
            call.reject("bad list")
            return
        }
        SharedStore.ack(saved)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
