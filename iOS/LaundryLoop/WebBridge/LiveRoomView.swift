// Loads a local laundry server in a WebView and keeps navigation on its origin.
import SwiftUI
import WebKit

struct LiveRoomView: UIViewRepresentable {
    let url: URL
    let onFailure: () -> Void

    static func localURL(_ input: String) -> URL? {
        guard var parts = URLComponents(string: input.trimmingCharacters(in: .whitespacesAndNewlines)),
              parts.scheme?.lowercased() == "http", let host = parts.host?.lowercased(),
              parts.user == nil, parts.password == nil,
              (1...65535).contains(parts.port ?? 80) else { return nil }
        if host == "localhost" {
            parts.host = "127.0.0.1"
        } else {
            let octets = host.split(separator: ".").compactMap { UInt8($0) }
            guard octets.count == 4, octets.map(String.init).joined(separator: ".") == host else { return nil }
            let local = octets[0] == 10 || octets[0] == 127 ||
                (octets[0] == 172 && (16...31).contains(octets[1])) ||
                (octets[0] == 192 && octets[1] == 168) || (octets[0] == 169 && octets[1] == 254)
            guard local else { return nil }
        }
        parts.scheme = "http"
        if parts.port == 80 { parts.port = nil }
        if parts.path.isEmpty { parts.path = "/" }
        return parts.url
    }

    func makeCoordinator() -> Coordinator { Coordinator(origin: url, onFailure: onFailure) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.addUserScript(WKUserScript(
            source: "window.laundryIPhone = true",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.load(URLRequest(url: url, timeoutInterval: 8))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        let origin: URL
        let onFailure: () -> Void

        init(origin: URL, onFailure: @escaping () -> Void) {
            self.origin = origin
            self.onFailure = onFailure
        }

        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            let candidate = action.request.url
            let sameOrigin = candidate?.scheme == origin.scheme && candidate?.host == origin.host &&
                (candidate?.port ?? 80) == (origin.port ?? 80)
            decisionHandler(action.targetFrame?.isMainFrame == true && sameOrigin ? .allow : .cancel)
        }

        func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { onFailure() }
        }
    }
}
