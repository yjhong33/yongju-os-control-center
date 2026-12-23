import Foundation
import AuthenticationServices
import CryptoKit
import Capacitor
import WebKit

/// Google sign-in for the app (2026-12-23). Google refuses OAuth inside a web view, so when the page heads for
/// /auth/login (or Google itself), the app runs the same Google flow in the system sign-in sheet instead:
///   1. /auth/native/start?challenge=S256(verifier) in ASWebAuthenticationSession
///   2. the server answers thirtydays://auth?code=… (sealed, 60 s, bound to the challenge)
///   3. POST /auth/native/exchange {code, verifier} → the ordinary session cookie, placed in this web view's store.
/// The verifier never leaves the app until step 3, so a code caught by another app is useless.
@objc(NativeAuthPlugin)
public class NativeAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "NativeAuthPlugin"
    public let jsName = "NativeAuth"
    public let pluginMethods: [CAPPluginMethod] = []
    private var sheet: ASWebAuthenticationSession?

    override public func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        guard let url = navigationAction.request.url, let base = bridge?.config.serverURL,
              navigationAction.targetFrame?.isMainFrame ?? true else { return nil }
        let signIn = url.host == base.host && url.path == "/auth/login"
        guard signIn || url.host == "accounts.google.com" else { return nil }
        let returnTo = signIn ? URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "returnTo" })?.value ?? "/" : "/"
        DispatchQueue.main.async { self.start(returnTo: returnTo, base: base) }
        return true
    }

    private func start(returnTo: String, base: URL) {
        guard sheet == nil else { return }
        let verifier = Self.randomToken()
        let challenge = Data(SHA256.hash(data: Data(verifier.utf8))).base64URL
        var start = URLComponents(url: base.appendingPathComponent("auth/native/start"), resolvingAgainstBaseURL: false)!
        start.queryItems = [URLQueryItem(name: "challenge", value: challenge), URLQueryItem(name: "returnTo", value: returnTo)]
        guard let startURL = start.url else { return }
        let session = ASWebAuthenticationSession(url: startURL, callbackURLScheme: "thirtydays") { [weak self] callback, error in
            DispatchQueue.main.async {
                guard let self else { return }
                self.sheet = nil
                guard error == nil, let callback, callback.host == "auth",
                      let code = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value
                else {
                    // Closed or cancelled. On a cold start the web view has no page yet: give it a way back in.
                    if self.webView?.url?.host != base.host { self.webView?.loadHTMLString(Self.signInPage(base), baseURL: nil) }
                    return
                }
                self.exchange(code: code, verifier: verifier, base: base)
            }
        }
        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = false // Google can remember the account between sign-ins
        sheet = session
        session.start()
    }

    private func exchange(code: String, verifier: String, base: URL) {
        var request = URLRequest(url: base.appendingPathComponent("auth/native/exchange"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(Self.origin(base), forHTTPHeaderField: "Origin")
        request.httpBody = try? JSONSerialization.data(withJSONObject: ["code": code, "verifier": verifier])
        // Ephemeral: the cookie goes only into the web view's store, never into a shared URLSession jar.
        URLSession(configuration: .ephemeral).dataTask(with: request) { [weak self] data, response, _ in
            guard let http = response as? HTTPURLResponse, http.statusCode == 200, let url = http.url else {
                DispatchQueue.main.async { self?.webView?.reload() }
                return
            }
            var fields: [String: String] = [:]
            for (key, value) in http.allHeaderFields { if let k = key as? String, let v = value as? String { fields[k] = v } }
            let cookies = HTTPCookie.cookies(withResponseHeaderFields: fields, for: url)
            let body = (try? JSONSerialization.jsonObject(with: data ?? Data())) as? [String: Any]
            let returnTo = body?["returnTo"] as? String ?? "/"
            DispatchQueue.main.async {
                guard let self, let store = self.webView?.configuration.websiteDataStore.httpCookieStore, !cookies.isEmpty else { return }
                let group = DispatchGroup()
                for cookie in cookies {
                    group.enter()
                    store.setCookie(cookie) { group.leave() }
                }
                group.notify(queue: .main) { self.open(returnTo, base: base) }
            }
        }.resume()
    }

    private func open(_ path: String, base: URL) {
        let safe = path.hasPrefix("/") && !path.hasPrefix("//") ? path : "/"
        guard let url = URL(string: safe, relativeTo: base)?.absoluteURL, url.host == base.host else { return }
        webView?.load(URLRequest(url: url))
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? UIWindow()
    }

    private static func signInPage(_ base: URL) -> String {
        """
        <!doctype html><html lang="ko"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
        <style>html,body{margin:0;height:100%;background:#101b20;color:#f0f4f3;font-family:-apple-system,sans-serif}
        main{height:100%;display:grid;place-items:center;text-align:center}
        .mark{font-family:Georgia,serif;font-size:28px;color:#d9c9a6;margin-bottom:28px}
        a{display:inline-block;padding:15px 28px;border-radius:999px;background:#a5d3c8;color:#152e2d;font-weight:600;text-decoration:none}</style>
        <main><div><div class="mark">30 Days</div><a href="\(base.absoluteString)">로그인</a></div></main></html>
        """
    }

    private static func origin(_ url: URL) -> String {
        "\(url.scheme ?? "https")://\(url.host ?? "")" + (url.port.map { ":\($0)" } ?? "")
    }

    private static func randomToken() -> String {
        var bytes = [UInt8](repeating: 0, count: 32)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        return Data(bytes).base64URL
    }
}

private extension Data {
    var base64URL: String {
        base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}
