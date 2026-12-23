import UIKit
import Capacitor

/// Capacitor's web view plus the widget bridge, and widget links ("thirtydays://open?path=/…") opened in place.
final class AppBridgeViewController: CAPBridgeViewController {
    static let openPath = Notification.Name("ThirtyDaysOpenPath")
    /// A link that arrived before the web view existed (the app was started by a widget tap).
    private static var waiting: String?
    private static var ready = false

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(NativeAuthPlugin())
        NotificationCenter.default.addObserver(forName: Self.openPath, object: nil, queue: .main) { [weak self] note in
            guard let path = note.object as? String else { return }
            self?.open(path: path)
        }
        Self.ready = true
        if let path = Self.waiting {
            Self.waiting = nil
            // After Capacitor's first load has started, so this one replaces it.
            DispatchQueue.main.async { [weak self] in self?.open(path: path) }
        }
    }

    private func open(path: String) {
        // Only an app path on the same site: "/projects/30days?id=…", never "//elsewhere" or a full address.
        guard path.hasPrefix("/"), !path.hasPrefix("//"), let base = bridge?.config.serverURL,
              let url = URL(string: path, relativeTo: base)?.absoluteURL, url.host == base.host else { return }
        webView?.load(URLRequest(url: url))
    }

    /// The widget's link scheme: thirtydays://open?path=%2Fprojects%2F30days
    static func handle(_ url: URL) -> Bool {
        guard url.scheme == "thirtydays", url.host == "open",
              let path = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "path" })?.value
        else { return false }
        if ready { NotificationCenter.default.post(name: openPath, object: path) } else { waiting = path }
        return true
    }
}
